import Link from 'next/link';
export default function NotFound() {
  return <div className="p-10 text-center"><p className="mb-3">Not found.</p><Link className="link" href="/">Dashboard</Link></div>;
}
