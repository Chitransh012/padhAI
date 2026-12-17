import { createBrowserRouter } from 'react-router-dom'
import { RootLayout } from './components/RootLayout.tsx'
import { GuestOnly, RequireAuth } from './auth/guards.tsx'
import Home from './pages/Home.tsx'
import SignIn from './pages/SignIn.tsx'
import SignUp from './pages/SignUp.tsx'
import Verify from './pages/Verify.tsx'
import ForgotPassword from './pages/ForgotPassword.tsx'
import Dashboard from './pages/Dashboard.tsx'
import Lecture from './pages/Lecture.tsx'
import NotFound from './pages/NotFound.tsx'
import StyleGuide from './pages/StyleGuide.tsx' // TEMPORARY

export const router = createBrowserRouter([
  {
    element: <RootLayout />,
    children: [
      { path: '/', element: <Home /> },

      // Signed-in users are sent on to /dashboard
      {
        element: <GuestOnly />,
        children: [
          { path: '/signin', element: <SignIn /> },
          { path: '/signup', element: <SignUp /> },
          { path: '/verify', element: <Verify /> },
          { path: '/forgot-password', element: <ForgotPassword /> },
        ],
      },

      // Signed-out users are sent to /signin
      {
        element: <RequireAuth />,
        children: [
          { path: '/dashboard', element: <Dashboard /> },
          { path: '/lecture/:id', element: <Lecture /> },
        ],
      },

      { path: '/style-guide', element: <StyleGuide /> }, // TEMPORARY
      { path: '*', element: <NotFound /> },
    ],
  },
])
