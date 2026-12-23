import { Field } from "./form";
export function NewPassword() {
  return (
    <>
      <Field label="Nouveau mot de passe" name="password" type="password" autoComplete="new-password" minLength={8} required hint="8 caractères minimum." />
      <Field label="Répète le mot de passe" name="again" type="password" autoComplete="new-password" minLength={8} required />
    </>
  );
}
