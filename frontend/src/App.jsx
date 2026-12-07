import { lazy, Suspense } from "react";
import { Toaster } from "react-hot-toast";
import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import HomePage from "./pages/HomePage";
import { CustomThemeProvider } from "./contexts/ThemeProvider";

const UploadPage = lazy(() => import('./pages/UploadPage'));
const DocumentChat = lazy(() => import('./pages/DocumentChat'));

function App() {
  return (
    <CustomThemeProvider>
      <Router>
        <Toaster/>
        <Suspense fallback={<p role="status" className="p-4">Loading workspace…</p>}><Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/upload" element={<UploadPage />} />
          <Route path="/chat" element={<DocumentChat />} />
        </Routes></Suspense>
      </Router>
    </CustomThemeProvider>
  );
}

export default App;
