import { Navigate, Route, Routes } from 'react-router'
import Layout from './components/Layout'
import Journal from './pages/Journal'
import Todo from './pages/Todo'

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Navigate to="/journal" replace />} />
        <Route path="journal" element={<Journal />} />
        <Route path="todo" element={<Todo />} />
        <Route path="*" element={<Navigate to="/journal" replace />} />
      </Route>
    </Routes>
  )
}
