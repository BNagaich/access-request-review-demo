import { Link } from 'react-router-dom';
import { EmptyState } from '../components/EmptyState';
import { usePageTitle } from '../components/usePageTitle';

export function NotFoundScreen({ what = 'page' }: { what?: string }) {
  usePageTitle('Not found');
  return (
    <>
      <h1>Not found</h1>
      <EmptyState icon="alert" title={`This door doesn't lead anywhere: the ${what} doesn't exist.`}>
        <p>It may have been cleared by “Reset demo”.</p>
        <Link to="/queue" className="btn btn-primary">
          Go to the queue
        </Link>
      </EmptyState>
    </>
  );
}
