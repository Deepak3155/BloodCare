import { RouterProvider } from 'react-router-dom';
import { ToastProvider } from './components/ui/Toast';
import { useEffect } from 'react';
import router from './routes';
import useAuthStore from './store/authStore';
import BloodCareChatbot from './components/BloodCareChatbot';

function App() {
  const { initialize } = useAuthStore();

  useEffect(() => {
    initialize();
  }, [initialize]);

  return (
    <>
      <ToastProvider />
      <RouterProvider router={router} />
      <BloodCareChatbot />
    </>
  );
}

export default App;