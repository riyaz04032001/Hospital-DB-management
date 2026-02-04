import {
  type RouteConfig,
  index,
  layout,
  prefix,
  route,
} from "@react-router/dev/routes";

export default [
  layout("./routes/auth/layout.tsx", [
    route("login", "./routes/auth/login.tsx"),
    route("register", "./routes/auth/register.tsx"),
    route("logout", "./routes/auth/logout.tsx"),
  ]),

  ...prefix("/admin", [
    layout("./routes/admin/layout.tsx", [
      index("./routes/admin/index.tsx"),

      // Admin Staff routes
      route("staff", "./routes/admin/staff/index.tsx"),
      route("staff/new", "./routes/admin/staff/new.tsx"),
      route("staff/:id/edit", "./routes/admin/staff/$id.edit.tsx"),

      // Admin Doctor routes
      route("doctors", "./routes/admin/doctors/index.tsx"),
      route("doctors/new", "./routes/admin/doctors/new.tsx"),
      route("doctors/:id/edit", "./routes/admin/doctors/$id.edit.tsx"),

      route("patients", "./routes/admin/patients.tsx"),
    ]),
  ]),

  // Staff routes
  ...prefix("/staff", [
    layout("./routes/staff/layout.tsx", [
      index("./routes/staff/index.tsx"),
      route("appointments", "./routes/staff/appointments.tsx"),
    ]),
  ]),

  // Doctor routes
  ...prefix("/doctor", [
    layout("./routes/doctor/layout.tsx", [
      index("./routes/doctor/index.tsx"),
      route("patient-slots", "./routes/doctor/patient-slots.tsx"),
      route("appointments", "./routes/doctor/appointments.tsx"),
    ]),
  ]),

  // Patient routes
  layout("./routes/patient/layout.tsx", [
    index("./routes/patient/index.tsx"),
    route("appointments", "./routes/patient/appointments.tsx"),
  ]),

  // Resource routes
  route("reset-password", "./routes/resources/reset-password.tsx"),
  route("make-primary", "./routes/resources/make-primary.tsx"),
] satisfies RouteConfig;
