import AuthGate from "@/features/auth/AuthGate";
import CreatureScreen from "@/features/creature-screen/CreatureScreen";

export default function Home() {
  return (
    <AuthGate>
      <CreatureScreen />
    </AuthGate>
  );
}
