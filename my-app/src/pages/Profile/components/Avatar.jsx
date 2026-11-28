import SafeAvatar from '../../../components/SafeAvatar';

export default function Avatar({ photoURL, initials }) {
  return (
    <SafeAvatar
      photoURL={photoURL}
      name={initials}
      className="w-24 h-24 rounded-3xl bg-[#a6f2d1] ring-4 ring-white shadow-lg flex-shrink-0"
      textClassName="text-3xl font-extrabold text-[#1b6b51]"
    />
  );
}
