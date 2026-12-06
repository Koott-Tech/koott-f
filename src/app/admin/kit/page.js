import BoardKit from '@/components/admin/BoardKit';

// The BoardUI kit inside the admin (admin redesign S0.2). The admin layout
// loads the BoardUI stylesheet and checks the signed-in role.
//
// The title is a <title> element, not a `metadata` export: on Next 15.5 a
// page-level metadata export changes the server tree, so React Aria's ids
// (labels, descriptions) no longer match on hydration.
export default function AdminKitPage() {
  return (
    <>
      <title>BoardUI kit | Koott admin</title>
      <BoardKit />
    </>
  );
}
