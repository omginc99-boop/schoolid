// Dev-only preview of the splash screen, so it can be looked at without
// having to catch a route mid-render. Not linked from anywhere; returns 404
// in production so it never ships as a reachable page.
import { notFound } from 'next/navigation';
import SplashScreen from '@/components/brand/SplashScreen';

export default function SplashPreview() {
  if (process.env.NODE_ENV === 'production') notFound();
  return <SplashScreen />;
}
