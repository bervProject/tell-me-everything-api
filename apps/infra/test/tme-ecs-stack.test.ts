import * as cdk from "aws-cdk-lib";
import { Template } from "aws-cdk-lib/assertions";
import { TmeEcsStack } from "../lib/tme-ecs-stack";

const EXPECTED_SECRETS = [
  "AUTH_SECRET",
  "DATABASE_URL",
  "ENCRYPT_SALT",
  "FRONTEND_URL",
  "HOSTNAME",
  "JWT_AUDIANCE",
  "JWT_ISSUERS",
  "LINE_CHANNEL_ACCESS_TOKEN",
  "LINE_CHANNEL_SECRET",
  "MONGO_DB_NAME",
  "MONGO_URL",
  "OAUTH_CLIENT_ID",
  "OAUTH_CLIENT_SECRET",
  "OAUTH_REDIRECT_URL",
  "OAUTH_SUBDOMAIN",
];

describe("TmeEcsStack", () => {
  const app = new cdk.App();
  const stack = new TmeEcsStack(app, "TestTmeEcsStack", {
    env: { account: "123456789012", region: "ap-southeast-1" },
  });
  const template = Template.fromStack(stack);
  const [service] = Object.values(
    template.findResources("AWS::ECS::ExpressGatewayService"),
  ) as any[];

  it("creates one express gateway service", () => {
    template.resourceCountIs("AWS::ECS::ExpressGatewayService", 1);
  });

  it("uses the tme ECR repository with the imageTag parameter", () => {
    expect(template.toJSON().Parameters.imageTag).toBeDefined();
    const image = JSON.stringify(service.Properties.PrimaryContainer.Image);
    expect(image).toContain("dkr.ecr");
    expect(image).toContain("/tme");
    expect(image).toContain('{"Ref":"imageTag"}');
  });

  it("uses /health as the health check path", () => {
    template.hasResourceProperties("AWS::ECS::ExpressGatewayService", {
      HealthCheckPath: "/health",
    });
  });

  it("exports the service URL output used by the deploy health check", () => {
    expect(template.toJSON().Outputs.ServiceUrl).toBeDefined();
  });

  it("passes exactly the expected secrets", () => {
    const secrets: { Name: string; ValueFrom: unknown }[] =
      service.Properties.PrimaryContainer.Secrets;
    expect(secrets.map((s) => s.Name).sort()).toEqual(
      [...EXPECTED_SECRETS].sort(),
    );
    for (const s of secrets) {
      expect(JSON.stringify(s.ValueFrom)).toContain(`:${s.Name}::`);
    }
  });
});
