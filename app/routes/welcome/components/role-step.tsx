import { Form, Link, useNavigation } from "react-router"

import { Button } from "~/components/ui/button"
import { Label } from "~/components/ui/label"
import { ErrorText } from "./error-text"
import { RoleInput } from "~/components/role-input"

/** Onboarding step 1: the role or job the user is looking for. */
export function RoleStep({ role, error }: { role: string | null; error: string | null }) {
  const navigation = useNavigation()
  const saving = navigation.state === "submitting" && navigation.formData?.get("intent") === "role"

  return (
    <section className="mx-auto flex w-full max-w-xl flex-col gap-6">
      <div className="text-center">
        <h1 className="text-3xl font-semibold tracking-tight">What job are you looking for?</h1>
        <p className="mt-2 text-muted-foreground">
          The role or kind of job you're applying for. You can change it later.
        </p>
      </div>
      <Form method="post" className="flex flex-col gap-4">
        <input type="hidden" name="intent" value="role" />
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="role">Role or job</Label>
          <RoleInput id="role" name="role" defaultValue={role ?? ""} className="h-11 text-base md:text-base" />
        </div>
        {error && <ErrorText>{error}</ErrorText>}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Button variant="ghost" nativeButton={false} render={<Link to="/welcome?step=resume" />}>
            Skip
          </Button>
          <Button type="submit" size="lg" disabled={saving}>
            {saving ? "Saving…" : "Continue"}
          </Button>
        </div>
      </Form>
    </section>
  )
}
