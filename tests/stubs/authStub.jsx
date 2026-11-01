// Isolert innstilt innlogging for kontomeny-testene: verken nettleser, token
// eller ekte utlogging. Bare tilstanden komponentene leser, og en talt logout.
export const authState = { isAuthenticated: false, user: null };

let calls = 0;

export const logout = () => {
  calls += 1;
};

export const logoutCalls = () => calls;
export const resetLogoutCalls = () => {
  calls = 0;
};

export const useAuth = () => ({
  ...authState,
  isLoadingAuth: false,
  isLoadingPublicSettings: false,
  authError: null,
  logout,
});

export const AuthProvider = ({ children }) => children;