import { StudentHome } from "@/components/student-home";
import { requireStudent } from "@/lib/session";

export default async function Page() {
  return <StudentHome profile={await requireStudent()} live />;
}
