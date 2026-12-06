import BoardKit from '@/components/admin/BoardKit';

// The BoardUI kit inside the admin (admin redesign S0.2). The admin layout
// loads the BoardUI stylesheet and checks the signed-in role.
export const metadata = { title: 'BoardUI kit' };

export default function AdminKitPage() {
  return <BoardKit />;
}
