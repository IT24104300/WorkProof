import { PagePlaceholder } from '@/components/shared/PagePlaceholder';
import { RecordDetail } from '@/components/shared/RecordDetail';

export default async function Page({ params }: { params: Promise<{ quoteId: string }> }) {
  const { quoteId } = await params;
  return (
    <RecordDetail kind="quote" id={quoteId}>
      <PagePlaceholder nested />
    </RecordDetail>
  );
}
