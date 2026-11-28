import { redirect } from 'next/navigation';

// F1 will send signed-in users to /app/overview (or /staff) from middleware.
export default function Home() {
  redirect('/login');
}
