# ECS Stack Deployment Guide

## Architecture Overview

The API runs on Amazon ECS (Fargate) behind an Application Load Balancer. It replaced AWS App Runner to cut cost with Fargate Spot (up to 70% cheaper than on-demand Fargate).

- ECR repository `tme` (managed by `TmeRepoStack`) holds the image. Container port is 3030.
- ECS cluster `tme-cluster`, service `tme-service`, Container Insights enabled.
- Capacity: Fargate Spot weight 4 and regular Fargate weight 1 (about 80/20), with a base of 1 task on regular Fargate so one task survives Spot interruptions.
- Auto-scaling 1 to 10 tasks on CPU (70%), memory (80%) and requests per target (1000).
- Secrets come from AWS Secrets Manager (`dev/AppRunner/tme`, 23 values) and are injected into the task. The task execution role reads them. The task role covers runtime permissions such as SES.
- Alarms: high CPU (85%), high memory (90%) and unhealthy targets.
- Defaults: 256 CPU units, 512 MiB, new VPC (so `cdk synth` needs no AWS credentials).
- Estimated cost is about $23-31/month. See `COST_ANALYSIS.md` for the comparison with the previous App Runner setup.

Fargate Spot tasks can be interrupted with a 2-minute notice. The regular Fargate base task and auto-scaling replace interrupted tasks.

## Migration History

Production runs on ECS Express. The API moved from AWS App Runner to ECS, and the App Runner stack, its dependency and its commented-out code have been removed from this repository. The Secrets Manager secret keeps its original name (dev/AppRunner/tme) and is still in use.

Useful troubleshooting commands:

```bash
aws ecs describe-services --cluster tme-cluster --services tme-service \
  --query 'services[0].events[0:10]'
aws ecs describe-tasks --cluster tme-cluster --tasks <task-arn> \
  --query 'tasks[0].containers[0].reason'
aws elbv2 describe-target-health --target-group-arn <target-group-arn>
```

## Prerequisites

1. **AWS CLI configured with appropriate profile**
   ```bash
   aws configure --profile your-profile-name
   ```

2. **CDK Bootstrap** (if not already done)
   ```bash
   # Using specific profile
   cdk bootstrap --profile your-profile-name
   
   # Or with explicit account/region
   cdk bootstrap aws://ACCOUNT-NUMBER/REGION --profile your-profile-name
   ```

3. **Docker image pushed to ECR**
   - Ensure your application image is available in the `tme` ECR repository
   - Note the image tag you want to deploy

## Configuration Options

### VPC Configuration

The stack supports two VPC modes:

1. **Create New VPC (Default - No AWS credentials needed for synth)**
   ```typescript
   useDefaultVpc: false  // Creates new VPC with 2 AZs and 1 NAT Gateway
   ```

2. **Use Default VPC (Requires AWS credentials)**
   ```typescript
   useDefaultVpc: true   // Looks up and uses existing default VPC
   ```

To use the default VPC, update `infra/bin/infra.ts`:
```typescript
new TmeEcsStack(app, "TmeEcsStack", {
  useDefaultVpc: true,  // Change to true
  // ... other config
  env: { 
    account: process.env.CDK_DEFAULT_ACCOUNT, 
    region: process.env.CDK_DEFAULT_REGION 
  },
});
```

### Resource Configuration

Adjust these parameters in `infra/bin/infra.ts`:

```typescript
new TmeEcsStack(app, "TmeEcsStack", {
  useDefaultVpc: false,
  minCapacity: 1,        // Minimum number of tasks
  maxCapacity: 10,       // Maximum number of tasks
  desiredCount: 2,       // Initial number of tasks
  cpu: 256,              // CPU units (256 = 0.25 vCPU)
  memoryLimitMiB: 512,   // Memory in MiB
});
```

## Deployment Commands

### 1. Synthesize CloudFormation Template

```bash
cd infra

# Without AWS profile (creates new VPC)
npm run cdk synth TmeEcsStack

# With AWS profile (can use default VPC)
npm run cdk synth TmeEcsStack -- --profile your-profile-name
```

### 2. Review Changes (Diff)

```bash
# Show what will change
npm run cdk diff TmeEcsStack -- --profile your-profile-name
```

### 3. Deploy Stack

```bash
# Deploy with specific image tag
npm run cdk deploy TmeEcsStack \
  --parameters imageTag=latest \
  --profile your-profile-name

# Deploy with approval prompt
npm run cdk deploy TmeEcsStack \
  --parameters imageTag=v1.0.0 \
  --profile your-profile-name \
  --require-approval any-change

# Deploy without approval (CI/CD)
npm run cdk deploy TmeEcsStack \
  --parameters imageTag=latest \
  --profile your-profile-name \
  --require-approval never
```

### 4. Deploy All Stacks

```bash
npm run cdk deploy --all \
  --parameters TmeEcsStack:imageTag=latest \
  --profile your-profile-name
```

## Automated Deployment (CI)

A push to `main` runs `.github/workflows/deploy.yml`:

1. Build the Docker image and push it to ECR tagged `sha-<commit>`.
2. `deploy-ecs` runs `cdk deploy TmeEcsStack --parameters imageTag=sha-<commit> --outputs-file cdk-outputs.json` using OIDC role assumption (no long-lived credentials).
3. ECS performs a rolling deployment with the circuit breaker enabled.
4. The "Verify service health" step reads `ServiceUrl` from the stack outputs and calls `/health` with retries. The job fails if the check never succeeds.

Pull requests that change `apps/infra` (`.github/workflows/infra.yml`) run the infrastructure tests and `cdk synth TmeEcsStack`.

## Post-Deploy Verification

1. `GET <ServiceUrl>/health` must return 200 with `{"status":"ok"}`. This is also the ALB target group health check path.
   ```bash
   curl --fail --retry 10 --retry-delay 15 --retry-all-errors "http://<ServiceUrl>/health"
   ```
2. The ECS service shows running count equal to desired count, and the target group shows healthy targets.
3. CloudWatch logs in `/aws/ecs/tme` show no startup errors.
4. Functional checks: authentication, message creation and opening, LINE webhook, MongoDB and PostgreSQL connectivity, and email sending.
5. Watch CPU, memory, error rate, response time, auto-scaling and Fargate Spot interruptions for 24-48 hours.

## Post-Deployment

### Get Load Balancer URL

```bash
# From CloudFormation outputs
aws cloudformation describe-stacks \
  --stack-name TmeEcsStack \
  --query 'Stacks[0].Outputs[?OutputKey==`LoadBalancerDNS`].OutputValue' \
  --output text \
  --profile your-profile-name
```

### Check Service Status

```bash
aws ecs describe-services \
  --cluster tme-cluster \
  --services tme-service \
  --profile your-profile-name
```

### View Logs

```bash
# Tail logs
aws logs tail /aws/ecs/tme --follow --profile your-profile-name

# View recent logs
aws logs tail /aws/ecs/tme --since 1h --profile your-profile-name
```

### List Running Tasks

```bash
aws ecs list-tasks \
  --cluster tme-cluster \
  --service-name tme-service \
  --profile your-profile-name
```

## Monitoring

### CloudWatch Metrics

Access CloudWatch Console to view:
- ECS Service CPU/Memory utilization
- ALB request count and response times
- Target health status
- Auto-scaling activities

### CloudWatch Alarms

The stack creates these alarms:
- `tme-high-cpu`: Alerts when CPU > 85%
- `tme-high-memory`: Alerts when memory > 90%
- `tme-unhealthy-targets`: Alerts when targets are unhealthy

## Updating the Stack

### Update Image Tag

```bash
npm run cdk deploy TmeEcsStack \
  --parameters imageTag=v1.1.0 \
  --profile your-profile-name
```

### Update Configuration

1. Modify `infra/bin/infra.ts` or `infra/lib/tme-ecs-stack.ts`
2. Review changes:
   ```bash
   npm run cdk diff TmeEcsStack -- --profile your-profile-name
   ```
3. Deploy:
   ```bash
   npm run cdk deploy TmeEcsStack \
     --parameters imageTag=latest \
     --profile your-profile-name
   ```

## Rollback

### Rollback to Previous Version

Every deployment from CI uses an immutable tag `imageTag=sha-<commit>`, so any earlier release can be redeployed by its commit SHA. ECS keeps the previous task definition revisions, and the service circuit breaker rolls back automatically when a deployment fails to become healthy.

```bash
# Redeploy a previous image (find the SHA in git log or the ECR tag list)
npm run cdk deploy TmeEcsStack \
  --parameters imageTag=sha-<previous-commit> \
  --profile your-profile-name
```

After the rollback, run the [post-deploy verification](#post-deploy-verification). To roll back a single service revision without CDK, point the service at an earlier task definition revision:

```bash
aws ecs update-service --cluster tme-cluster --service tme-service \
  --task-definition <family>:<previous-revision> --profile your-profile-name
```

The next CDK deploy overwrites this manual change, so follow it with a CDK deploy of the matching `sha-<commit>`.

## Cleanup

### Delete ECS Stack

```bash
npm run cdk destroy TmeEcsStack --profile your-profile-name
```

**Note**: This will delete:
- ECS Cluster and Service
- Application Load Balancer
- VPC (if created by stack)
- CloudWatch Log Groups
- IAM Roles

The ECR repository will NOT be deleted (managed by TmeRepoStack).

## Troubleshooting

### Issue: Synthesis fails with VPC lookup error

**Solution**: Set `useDefaultVpc: false` in `infra/bin/infra.ts` to create a new VPC instead.

### Issue: Tasks keep stopping

**Solution**: Check CloudWatch logs for errors:
```bash
aws logs tail /aws/ecs/tme --follow --profile your-profile-name
```

### Issue: Health checks failing

**Solution**: 
1. Verify container listens on port 3030
2. Check health endpoint returns 200 OK
3. Review security group rules

### Issue: Cannot pull image from ECR

**Solution**: 
1. Verify image exists in ECR
2. Check task execution role has ECR permissions
3. Verify image tag is correct

## Cost Optimization

### Monitor Costs

```bash
# View cost breakdown
aws ce get-cost-and-usage \
  --time-period Start=2024-01-01,End=2024-01-31 \
  --granularity MONTHLY \
  --metrics BlendedCost \
  --group-by Type=SERVICE \
  --profile your-profile-name
```

### Optimization Tips

1. **Use Fargate Spot** (already configured)
   - 70% cost savings vs regular Fargate
   - Stack uses 80% Spot, 20% regular Fargate

2. **Right-size resources**
   - Monitor actual CPU/memory usage
   - Adjust `cpu` and `memoryLimitMiB` accordingly

3. **Optimize auto-scaling**
   - Review scaling metrics after 1-2 weeks
   - Adjust thresholds in `infra/lib/tme-ecs-stack.ts`

4. **Scale down during off-peak**
   - Add scheduled scaling rules
   - Reduce `minCapacity` during low-traffic periods

## Security Best Practices

1. **Use AWS Secrets Manager** (already configured)
   - All secrets stored in `dev/AppRunner/tme`
   - Never commit secrets to code

2. **IAM Roles**
   - Task Execution Role: Minimal permissions for ECS
   - Task Role: Application runtime permissions

3. **Network Security**
   - ALB in public subnets
   - ECS tasks in private subnets (if using new VPC)
   - Security groups restrict access

4. **Enable Container Insights** (already enabled)
   - Monitor for security anomalies
   - Track resource usage patterns

## Support

For issues or questions:
- Check CloudWatch Logs: `/aws/ecs/tme`
- Review ECS service events in AWS Console
- See `IMPLEMENTATION_GUIDE.md` and `COST_ANALYSIS.md` in this directory
- AWS ECS Documentation: https://docs.aws.amazon.com/ecs/

## Next Steps

After successful deployment:

1. **Monitor for 24-48 hours**
   - Check error rates
   - Monitor response times
   - Verify auto-scaling behavior

2. **Update DNS**
   - Point domain to ALB DNS name
   - Use Route 53 for weighted routing (gradual migration)

3. **Optimize**
   - Adjust resources based on actual usage
   - Fine-tune auto-scaling thresholds
   - Review cost metrics

4. **Document**
   - Update runbooks
   - Document any custom configurations
   - Share lessons learned with team