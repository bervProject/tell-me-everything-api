import React, { useState } from 'react';
import Badge from '@mui/material/Badge';
import IconButton from '@mui/material/IconButton';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import NotificationsIcon from '@mui/icons-material/Notifications';
import feathersClient from '../feathersClient';
import useUnreadCount from '../hooks/useUnreadCount';
import { bellLabel, formatBadge } from '../services/notifications';

interface UnreadMessage {
  id: number | string;
  createdBy?: string;
  createdAt?: string;
}

const NotificationBell: React.FC = () => {
  const count = useUnreadCount();
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
  const [items, setItems] = useState<UnreadMessage[]>([]);

  const handleOpen = async (event: React.MouseEvent<HTMLElement>) => {
    setAnchorEl(event.currentTarget);
    try {
      const result: { data?: UnreadMessage[] } | UnreadMessage[] =
        await feathersClient
          .service('message')
          .find({ query: { openedAt: null, $limit: 10 } });
      const data = Array.isArray(result) ? result : (result?.data ?? []);
      setItems(data);
    } catch {
      setItems([]);
    }
  };
  const handleClose = () => setAnchorEl(null);

  return (
    <>
      <IconButton
        color="inherit"
        aria-label={bellLabel(count)}
        onClick={handleOpen}
      >
        <Badge badgeContent={formatBadge(count)} color="error">
          <NotificationsIcon />
        </Badge>
      </IconButton>
      <Menu anchorEl={anchorEl} open={Boolean(anchorEl)} onClose={handleClose}>
        {items.length === 0 ? (
          <MenuItem disabled>No unread messages</MenuItem>
        ) : (
          items.map((m) => (
            <MenuItem
              key={m.id}
              component="a"
              href={`#/message/${m.id}/show`}
              onClick={handleClose}
            >
              {`Message from ${m.createdBy ?? 'unknown'}`}
            </MenuItem>
          ))
        )}
      </Menu>
    </>
  );
};

export default NotificationBell;
