import { isRouteErrorResponse, Link, Navigate, useRouteError, type RouteObject } from 'react-router';
import { StatePanel } from '@/shared/ui';
import { ShipmentDetailPage } from '@/pages/shipment-detail';
import { ShipmentsPage } from '@/pages/shipments';
import { AppLayout } from '../layout/AppLayout';

function RouteError() {
  const error = useRouteError();
  const notFound = isRouteErrorResponse(error) && error.status === 404;
  return (
    <div style={{ maxWidth: 640, margin: '48px auto', padding: '0 16px' }}>
      <StatePanel
        tone={notFound ? 'neutral' : 'error'}
        title={notFound ? 'Page not found' : 'Something went wrong'}
        action={<Link to="/shipments">Go to the review queue</Link>}
      >
        <p>{notFound ? 'This address does not match any page.' : 'The page failed to display. Reloading may help.'}</p>
      </StatePanel>
    </div>
  );
}

function NotFoundPage() {
  return (
    <StatePanel title="Page not found" action={<Link to="/shipments">Go to the review queue</Link>}>
      <p>This address does not match any page.</p>
    </StatePanel>
  );
}

export const routes: RouteObject[] = [
  {
    path: '/',
    element: <AppLayout />,
    errorElement: <RouteError />,
    children: [
      { index: true, element: <Navigate to="/shipments" replace /> },
      { path: 'shipments', element: <ShipmentsPage /> },
      { path: 'shipments/:id', element: <ShipmentDetailPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];
