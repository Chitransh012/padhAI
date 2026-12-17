import { createBrowserRouter } from 'react-router-dom'
import { RootLayout } from './components/RootLayout.tsx'
import Home from './pages/Home.tsx'
import SignIn from './pages/SignIn.tsx'
import SignUp from './pages/SignUp.tsx'
import Dashboard from './pages/Dashboard.tsx'
import Lecture from './pages/Lecture.tsx'
import NotFound from './pages/NotFound.tsx'
import StyleGuide from './pages/StyleGuide.tsx' // TEMPORARY

export const router = createBrowserRouter([
  {
    element: <RootLayout />,
    children: [
      { path: '/', element: <Home /> },
      { path: '/signin', element: <SignIn /> },
      { path: '/signup', element: <SignUp /> },
      { path: '/dashboard', element: <Dashboard /> },
      { path: '/lecture/:id', element: <Lecture /> },
      { path: '/style-guide', element: <StyleGuide /> }, // TEMPORARY
      { path: '*', element: <NotFound /> },
    ],
  },
])
