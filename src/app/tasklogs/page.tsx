// Server wrapper page – forces dynamic rendering so Next.js will not attempt static pre-render.
export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';

import TaskLogsClient from './TaskLogsClient';

export default function TaskLogsPage() {
  return <TaskLogsClient />;
}

