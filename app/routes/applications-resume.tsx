import { redirect } from "react-router"
import type { Route } from "./+types/applications-resume"

/** The tailor page is now the Resume tab of the application page. Old links still work. */
export function loader({ params, request }: Route.LoaderArgs) {
  const search = new URL(request.url).search
  return redirect(`/applications/${params.id}/edit${search}`)
}
