import React from 'react';
import { STATUS_LIST } from '../data/initialData';
import { Clock, CheckCircle2, AlertCircle, Wrench, XCircle, Ban } from 'lucide-react';

const icons = {
  PENDING: Clock,
  ACCEPTED: CheckCircle2,
  IN_PROGRESS: Wrench,
  COMPLETED: CheckCircle2,
  REJECTED: XCircle,
  CANCELLED: Ban,
};

export default function StatusBadge({ status }) {
  const info = STATUS_LIST[status] || { label: status, color: 'slate' };
  const IconComponent = icons[status] || AlertCircle;

  return (
    <span className={`badge badge-${info.color}`}>
      <IconComponent size={13} strokeWidth={2.5} />
      {info.label}
    </span>
  );
}
