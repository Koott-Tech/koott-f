import MyProfilePage from '@/components/admin/profileChanges/MyProfilePage';

// /psychologist/profile: a therapist changes their own public profile.
export const metadata = { title: 'My profile' };

export default function PsychologistProfilePage() {
  return <MyProfilePage />;
}
