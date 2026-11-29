import { useState } from "react";
import { Navigate, RouterProvider, createBrowserRouter } from "react-router-dom";
import AuthProvider from "./lib/AuthProvider";
import { newBoardId } from "./lib/ids";
import AuthPage from "./pages/AuthPage";
import BoardPage from "./pages/BoardPage";
import LandingPage from "./pages/LandingPage";
import NotFound from "./pages/NotFound";
import "./App.css";

function NewBoard() {
  const [id] = useState(newBoardId);
  return <Navigate to={`/board/${id}`} replace />;
}

const router = createBrowserRouter([
  { path: "/", element: <LandingPage />, errorElement: <NotFound /> },
  { path: "/board/:roomId", element: <BoardPage />, errorElement: <NotFound /> },
  // Old links pointed at a single shared /whiteboard page; give them a fresh board instead.
  { path: "/whiteboard", element: <NewBoard /> },
  { path: "/signin", element: <AuthPage mode="signin" /> },
  { path: "/signup", element: <AuthPage mode="signup" /> },
  // Old development-branch route for the signed-in home page.
  { path: "/mainpage", element: <Navigate to="/" replace /> },
  { path: "*", element: <NotFound /> },
]);

export default function App() {
  return (
    <AuthProvider>
      <RouterProvider router={router} />
    </AuthProvider>
  );
}
