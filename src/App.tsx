import { Routes, Route } from 'react-router-dom'
import { ToastProvider } from '@/components/shared/Toast'
import ProjectList from '@/components/project/ProjectList'
import ProjectWizard from '@/components/wizard/ProjectWizard'
import Workspace from '@/components/layout/Workspace'

export default function App() {
  return (
    <ToastProvider>
      <Routes>
        <Route path="/" element={<ProjectList />} />
        <Route path="/project/:id/wizard" element={<ProjectWizard />} />
        <Route path="/project/:id" element={<Workspace />} />
      </Routes>
    </ToastProvider>
  )
}
