import type { Appointment, Department, Doctor } from '@/types';
import { DEPARTMENT_ROOMS } from './layout';

/**
 * Prototype records. Entirely fictional, entirely local — the kiosk contacts
 * no service and holds no real patient data.
 *
 * One department per room, matching the eight signage boards on the physical
 * model, each with a consulting doctor and one appointment.
 *
 * Appointment ids run NAV1000 to NAV1007 in the same west-to-east order as
 * the rooms, so the last digit is the room number minus one — easy to call
 * out during a demo without consulting a list.
 */

export const DOCTORS: Doctor[] = [
  { id: 'd_kumar', name: 'Dr. S. Kumar', qualification: 'MS Ophthalmology', departmentId: 'r_g_01' },
  { id: 'd_divya', name: 'Dr. Divya Ramesh', qualification: 'MS Obstetrics & Gynaecology', departmentId: 'r_g_02' },
  { id: 'd_priya', name: 'Dr. Priya Nair', qualification: 'MS Otorhinolaryngology', departmentId: 'r_g_03' },
  { id: 'd_arun', name: 'Dr. Arun Deshpande', qualification: 'MD Emergency Medicine', departmentId: 'r_g_04' },
  { id: 'd_lakshmi', name: 'Dr. Lakshmi Venkatesh', qualification: 'DM Neurology', departmentId: 'r_f_01' },
  { id: 'd_anand', name: 'Dr. Anand Krishnan', qualification: 'DM Cardiology', departmentId: 'r_f_02' },
  { id: 'd_meena', name: 'Dr. Meena Raghavan', qualification: 'MD Radiology', departmentId: 'r_f_03' },
  { id: 'd_rajesh', name: 'Dr. Rajesh Kumar', qualification: 'MS Orthopaedics', departmentId: 'r_f_04' },
];

export const DEPARTMENTS: Department[] = DEPARTMENT_ROOMS.map((room) => ({
  id: room.id,
  name: room.label,
  floor: room.floor,
  roomId: room.id,
  doctorIds: DOCTORS.filter((d) => d.departmentId === room.id).map((d) => d.id),
}));

export const APPOINTMENTS: Appointment[] = [
  { id: 'NAV1000', patientName: 'Anitha R.', doctorId: 'd_kumar', departmentId: 'r_g_01', slot: 'Today, 09:15' },
  { id: 'NAV1001', patientName: 'Karthik S.', doctorId: 'd_divya', departmentId: 'r_g_02', slot: 'Today, 10:00' },
  { id: 'NAV1002', patientName: 'Fathima M.', doctorId: 'd_priya', departmentId: 'r_g_03', slot: 'Today, 10:45' },
  { id: 'NAV1003', patientName: 'Vignesh P.', doctorId: 'd_arun', departmentId: 'r_g_04', slot: 'Today, 11:30' },
  { id: 'NAV1004', patientName: 'Deepa K.', doctorId: 'd_lakshmi', departmentId: 'r_f_01', slot: 'Today, 12:15' },
  { id: 'NAV1005', patientName: 'Mohan J.', doctorId: 'd_anand', departmentId: 'r_f_02', slot: 'Today, 14:00' },
  { id: 'NAV1006', patientName: 'Sangeetha V.', doctorId: 'd_meena', departmentId: 'r_f_03', slot: 'Today, 14:45' },
  { id: 'NAV1007', patientName: 'Rahul B.', doctorId: 'd_rajesh', departmentId: 'r_f_04', slot: 'Today, 15:30' },
];

export const departmentById = (id: string) => DEPARTMENTS.find((d) => d.id === id);
export const doctorById = (id: string) => DOCTORS.find((d) => d.id === id);

/** Appointment lookup is case- and whitespace-insensitive; visitors type badly. */
export const appointmentById = (raw: string) => {
  const needle = raw.trim().toUpperCase();
  return APPOINTMENTS.find((a) => a.id === needle);
};
