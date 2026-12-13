// Route-level loading UI. Next renders this while the server component tree
// for a route is still resolving, so it appears for exactly as long as there
// is real work and disappears the moment there is not.
import SplashScreen from '@/components/brand/SplashScreen';

export default function Loading() {
  return <SplashScreen />;
}
