import type { Appointment, Department, Doctor } from '@/types';
import { DEPARTMENT_ROOMS } from './layout';

/**
 * Prototype records. Entirely fictional, entirely local — the kiosk contacts
 * no service and holds no real patient data.
 *
 * One department per room, matching the eight signage boards on the physical
 * model. Only the four doctors named in the brief are listed; the other four
 * departments have none rather than invented ones.
 */

export const DOCTORS: Doctor[] = [
  { id: 'd_priya', name: 'Dr. Priya Nair', qualification: 'MS ENT', departmentId: 'r_g_02' },
  { id: 'd_kumar', name: 'Dr. S. Kumar', qualification: 'MS Ophthalmology', departmentId: 'r_g_03' },
  { id: 'd_rajesh', name: 'Dr. Rajesh Kumar', qualification: 'MS Orthopaedics', departmentId: 'r_f_02' },
  { id: 'd_meena', name: 'Dr. Meena Raghavan', qualification: 'MD Radiology', departmentId: 'r_f_04' },
];

export const DEPARTMENTS: Department[] = DEPARTMENT_ROOMS.map((room) => ({
  id: room.id,
  name: room.label,
  floor: room.floor,
  roomId: room.id,
  doctorIds: DOCTORS.filter((d) => d.departmentId === room.id).map((d) => d.id),
}));

export const APPOINTMENTS: Appointment[] = [
  { id: 'NAV1001', patientName: 'A. Visitor', doctorId: 'd_rajesh', departmentId: 'r_f_02', slot: 'Today, 10:30' },
  { id: 'NAV1002', patientName: 'B. Visitor', doctorId: 'd_priya', departmentId: 'r_g_02', slot: 'Today, 11:15' },
  { id: 'NAV1003', patientName: 'C. Visitor', doctorId: 'd_kumar', departmentId: 'r_g_03', slot: 'Today, 12:00' },
  { id: 'NAV1004', patientName: 'D. Visitor', doctorId: 'd_meena', departmentId: 'r_f_04', slot: 'Today, 14:45' },
];

export const departmentById = (id: string) => DEPARTMENTS.find((d) => d.id === id);
export const doctorById = (id: string) => DOCTORS.find((d) => d.id === id);

/** Appointment lookup is case- and whitespace-insensitive; visitors type badly. */
export const appointmentById = (raw: string) => {
  const needle = raw.trim().toUpperCase();
  return APPOINTMENTS.find((a) => a.id === needle);
};
