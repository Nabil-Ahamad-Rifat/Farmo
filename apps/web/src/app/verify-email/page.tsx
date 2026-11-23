import VerifyEmailForm from './VerifyEmailForm';

export const metadata = {
  title: 'Verify email | Farm Manager',
  referrer: 'no-referrer',
  robots: { index: false, follow: false },
};

export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string | string[] }>;
}) {
  const params = await searchParams;
  const token = typeof params.token === 'string' ? params.token : '';

  return <VerifyEmailForm token={token} />;
}
