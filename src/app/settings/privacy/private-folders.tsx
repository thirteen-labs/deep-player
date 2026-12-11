import { Redirect } from 'expo-router';

/** Retired route (spec 0002): the vault now lives at /settings/private-vault. */
export default function PrivateFoldersRedirect() {
  return <Redirect href="/settings/private-vault" />;
}
