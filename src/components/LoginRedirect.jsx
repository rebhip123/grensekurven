import { Navigate, useLocation } from "react-router-dom";

// Sender gjester til innlogging og tar vare på hvor de kom fra, slik at
// innloggingen lander tilbake på samme side (f.eks. handlelisten).
export default function LoginRedirect() {
  const location = useLocation();
  const returnTo = location.pathname + location.search;
  const target =
    returnTo && returnTo !== "/"
      ? `/login?returnTo=${encodeURIComponent(returnTo)}`
      : "/login";
  return <Navigate to={target} replace />;
}