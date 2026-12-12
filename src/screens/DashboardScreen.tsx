import { Link } from 'react-router-dom';
import { usePageTitle } from '../components/usePageTitle';

export function DashboardScreen() {
  usePageTitle('Dashboard');
  return (
    <>
      <h1>Dashboard</h1>
      <p>
        <Link to="/queue">Go to the queue</Link>
      </p>
    </>
  );
}
