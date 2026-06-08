import { createBrowserRouter, RouterProvider, Navigate } from "react-router-dom";
import ProtectedRoute from "../components/ProtectedRoute";
import { lazy, Suspense } from "react";

const LoginPage      = lazy(() => import("../pages/LoginPage"));
const RegisterPage   = lazy(() => import("../pages/RegisterPage"));
const CatalogPage    = lazy(() => import("../pages/CatalogPage"));
const CreateGamePage = lazy(() => import("../pages/CreateGamePage"));

function PageLoader() {
  return (
    <div className="min-h-screen bg-neutral-950 flex items-center justify-center">
      <span className="text-amber-400 font-mono text-sm tracking-widest animate-pulse">
        LOADING…
      </span>
    </div>
  );
}

const router = createBrowserRouter([
  { index: true, element: <Navigate to="/login" replace /> },
  {
    path: "/login",
    element: <Suspense fallback={<PageLoader />}><LoginPage /></Suspense>,
  },
  {
    path: "/register",
    element: <Suspense fallback={<PageLoader />}><RegisterPage /></Suspense>,
  },
  {
    element: <ProtectedRoute allowedRoles={["Player", "Game_Master"]} />,
    children: [
      {
        path: "/catalog",
        element: <Suspense fallback={<PageLoader />}><CatalogPage /></Suspense>,
      },
    ],
  },
  {
    element: <ProtectedRoute allowedRoles={["Game_Master"]} />,
    children: [
      {
        path: "/create-game",
        element: <Suspense fallback={<PageLoader />}><CreateGamePage /></Suspense>,
      },
    ],
  },
  { path: "*", element: <Navigate to="/login" replace /> },
]);

export default function AppRouter() {
  return <RouterProvider router={router} />;
}
