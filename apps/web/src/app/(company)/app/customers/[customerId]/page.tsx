import { PagePlaceholder } from '@/components/shared/PagePlaceholder';
import { RecordDetail } from '@/components/shared/RecordDetail';

export default async function Page({ params }: { params: Promise<{ customerId: string }> }) {
  const { customerId } = await params;
  return (
    <RecordDetail kind="customer" id={customerId}>
      <PagePlaceholder nested />
    </RecordDetail>
  );
}
