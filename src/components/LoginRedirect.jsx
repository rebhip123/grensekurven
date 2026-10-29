import { Navigate, useLocation } from "react-router-dom";
import { withReturnTo } from "@/lib/authReturnTo";

// Sender gjester til innlogging og tar vare på hvor de kom fra, slik at
// innloggingen lander tilbake på samme side (f.eks. handlelisten). Returadressen
// bygges med samme hjelper som resten av innloggingsflyten.
export default function LoginRedirect() {
  const location = useLocation();
  const returnTo = location.pathname + location.search;
  return <Navigate to={withReturnTo("/login", returnTo)} replace />;
}