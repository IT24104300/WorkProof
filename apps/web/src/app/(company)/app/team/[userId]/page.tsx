import { PagePlaceholder } from '@/components/shared/PagePlaceholder';
import { RecordDetail } from '@/components/shared/RecordDetail';

export default async function Page({ params }: { params: Promise<{ userId: string }> }) {
  const { userId } = await params;
  return (
    <RecordDetail kind="teamMember" id={userId}>
      <PagePlaceholder nested />
    </RecordDetail>
  );
}
