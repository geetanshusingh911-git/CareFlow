import { BrowserRouter, Route, Routes } from "react-router-dom";

import { Layout } from "./components/Layout";
import { AppointmentDetailPage } from "./pages/AppointmentDetailPage";
import { AppointmentFormPage } from "./pages/AppointmentFormPage";
import { AppointmentsListPage } from "./pages/AppointmentsListPage";
import { DashboardPage } from "./pages/DashboardPage";
import { DoctorDetailPage } from "./pages/DoctorDetailPage";
import { DoctorFormPage } from "./pages/DoctorFormPage";
import { DoctorsListPage } from "./pages/DoctorsListPage";
import { MedicalRecordDetailPage } from "./pages/MedicalRecordDetailPage";
import { MedicalRecordFormPage } from "./pages/MedicalRecordFormPage";
import { MedicalRecordsListPage } from "./pages/MedicalRecordsListPage";
import { PatientDetailPage } from "./pages/PatientDetailPage";
import { PatientFormPage } from "./pages/PatientFormPage";
import { PatientsListPage } from "./pages/PatientsListPage";

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<DashboardPage />} />

          <Route path="/patients" element={<PatientsListPage />} />
          <Route path="/patients/new" element={<PatientFormPage />} />
          <Route path="/patients/:id" element={<PatientDetailPage />} />
          <Route path="/patients/:id/edit" element={<PatientFormPage />} />

          <Route path="/doctors" element={<DoctorsListPage />} />
          <Route path="/doctors/new" element={<DoctorFormPage />} />
          <Route path="/doctors/:id" element={<DoctorDetailPage />} />
          <Route path="/doctors/:id/edit" element={<DoctorFormPage />} />

          <Route path="/appointments" element={<AppointmentsListPage />} />
          <Route path="/appointments/new" element={<AppointmentFormPage />} />
          <Route path="/appointments/:id" element={<AppointmentDetailPage />} />

          <Route path="/medical-records" element={<MedicalRecordsListPage />} />
          <Route path="/medical-records/new" element={<MedicalRecordFormPage />} />
          <Route path="/medical-records/:id" element={<MedicalRecordDetailPage />} />
          <Route path="/medical-records/:id/edit" element={<MedicalRecordFormPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;
