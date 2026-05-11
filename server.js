const express = require("express");
const mysql = require("mysql2/promise");
const cors = require("cors");
const fs = require("fs");
const path = require("path");
require("dotenv").config();

const app = express();
const serverPort = Number(process.env.PORT) || 3000;
const uploadsDir = path.join(__dirname, "uploads", "proyectos");
const defaultEmployees = [
  {
    name: "Lesly Florentino",
    email: "lesly@zonapark.local",
    cargo: "Coordinacion",
    departamento: "Operaciones",
  },
  {
    name: "Sara Perez",
    email: "sara@zonapark.local",
    cargo: "Atencion al cliente",
    departamento: "Experiencia",
  },
  {
    name: "Eliwander Sandobal",
    email: "eliwander@zonapark.local",
    cargo: "Operaciones",
    departamento: "Campo",
  },
  {
    name: "Gilbert Hernandez",
    email: "gilbert@zonapark.local",
    cargo: "Supervision",
    departamento: "Calidad",
  },
];
const defaultTeams = [
  {
    key: "equipo-repintacion",
    name: "Equipo de repintacion",
    members: ["Pedro Martinez", "Juan Gómez", "Clara Rosario"],
  },
  {
    key: "equipo-remodelacion",
    name: "Equipo de remodelacion",
    members: ["Rosa Peña", "Juliana Santos"],
  },
  {
    key: "equipo-mantenimiento",
    name: "Equipo de mantenimiento",
    members: ["Juan Gómez", "Ramón Martinez", "Greicy López"],
  },
  {
    key: "equipo-1",
    name: "Equipo 1",
    members: ["Melissa Yang", "Ana Marie", "Joey Jaice"],
  },
  {
    key: "equipo-2",
    name: "Equipo 2",
    members: ["Juan Gómez", "Clara Rosario", "Joey Jaice"],
  },
];

fs.mkdirSync(uploadsDir, { recursive: true });

app.use(cors());
app.use(express.json({ limit: "25mb" }));
app.use(express.urlencoded({ extended: true, limit: "25mb" }));
app.use(express.static(__dirname));

const pool = mysql.createPool({
  host: process.env.DB_HOST || "127.0.0.1",
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME || "ZonaParkDB",
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});

function slugify(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

function buildClientUsername(fullName, email) {
  const emailPrefix = String(email || "").split("@")[0];
  const base = slugify(emailPrefix || fullName || "cliente");
  return `${base}-${Date.now().toString().slice(-5)}`;
}

function buildCode(prefix) {
  return `${prefix}-${Date.now()}`;
}

function normalizeBool(value) {
  return value === true || value === "true" || value === "1" || value === 1;
}

function escapeForFilename(value) {
  return String(value || "archivo")
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, "-")
    .replace(/\s+/g, "-")
    .slice(0, 80);
}

function parseDataUrl(dataUrl) {
  const match = String(dataUrl || "").match(/^data:(.+);base64,(.+)$/);
  if (!match) {
    return null;
  }

  return {
    mimeType: match[1],
    buffer: Buffer.from(match[2], "base64"),
  };
}

function getExtensionFromMime(mimeType) {
  if (mimeType === "image/png") return ".png";
  if (mimeType === "image/jpeg") return ".jpg";
  if (mimeType === "image/webp") return ".webp";
  if (mimeType === "image/gif") return ".gif";
  return ".bin";
}

function sendError(res, error, fallbackMessage = "Ocurrio un error interno.") {
  console.error(error);
  res.status(500).json({
    error: error?.message || fallbackMessage,
  });
}

async function ensureDefaultEmployees(connection) {
  const [[employeeCount]] = await connection.query(
    "SELECT COUNT(*) AS total FROM empleados"
  );

  if (Number(employeeCount?.total || 0) > 0) {
    return;
  }

  for (const employee of defaultEmployees) {
    const username = slugify(employee.name);
    const [[existingUser]] = await connection.query(
      "SELECT id_usuario FROM usuarios WHERE correo = ? LIMIT 1",
      [employee.email]
    );

    const userId = existingUser?.id_usuario
      ? existingUser.id_usuario
      : (
          await connection.query(
            `
            INSERT INTO usuarios
              (username, nombre_completo, correo, telefono, password_hash, tipo_usuario)
            VALUES (?, ?, ?, NULL, ?, 'empleado')
            `,
            [username, employee.name, employee.email, "temporal-zonapark"]
          )
        )[0].insertId;

    await connection.query(
      `
      INSERT INTO empleados (id_usuario, cargo, departamento)
      VALUES (?, ?, ?)
      `,
      [userId, employee.cargo, employee.departamento]
    );
  }
}

async function getDefaultEmployeeId(connection) {
  await ensureDefaultEmployees(connection);
  const [employees] = await connection.query(
    "SELECT id_empleado FROM empleados ORDER BY id_empleado ASC LIMIT 1"
  );
  return employees[0]?.id_empleado || null;
}

async function resolveTeamMembers(connection, teamKey) {
  await ensureDefaultEmployees(connection);
  const team = defaultTeams.find((item) => item.key === teamKey) || null;
  if (!team) {
    return { team: null, employeeIds: [] };
  }

  const [rows] = await connection.query(
    `
    SELECT e.id_empleado, u.nombre_completo
    FROM empleados e
    INNER JOIN usuarios u ON u.id_usuario = e.id_usuario
    WHERE u.nombre_completo IN (?)
    ORDER BY u.nombre_completo ASC
    `,
    [team.members]
  );

  return {
    team,
    employeeIds: rows.map((row) => Number(row.id_empleado)).filter(Boolean),
  };
}

async function syncProjectProgress(connection, projectId) {
  const normalizedProjectId = Number(projectId || 0);
  if (!normalizedProjectId) {
    return;
  }

  const [[projectRow]] = await connection.query(
    "SELECT estado FROM proyectos WHERE id_proyecto = ? LIMIT 1",
    [normalizedProjectId]
  );

  if (!projectRow) {
    return;
  }

  const [[stats]] = await connection.query(
    `
    SELECT
      COUNT(*) AS total,
      SUM(CASE WHEN estado = 'completado' THEN 1 ELSE 0 END) AS completadas,
      SUM(CASE WHEN estado = 'en_proceso' THEN 1 ELSE 0 END) AS en_proceso
    FROM seguimiento_proyecto
    WHERE id_proyecto = ?
    `,
    [normalizedProjectId]
  );

  const total = Number(stats?.total || 0);
  const completed = Number(stats?.completadas || 0);
  const inProgress = Number(stats?.en_proceso || 0);
  const percentage = total > 0 ? Math.round((completed / total) * 100) : 0;

  let nextState = projectRow.estado;
  if (projectRow.estado !== "cancelado" && projectRow.estado !== "pausado") {
    if (total > 0 && completed === total) {
      nextState = "terminado";
    } else if (inProgress > 0 || completed > 0) {
      nextState = "en_proceso";
    } else {
      nextState = "pendiente";
    }
  }

  await connection.query(
    `
    UPDATE proyectos
    SET porcentaje_avance = ?, estado = ?
    WHERE id_proyecto = ?
    `,
    [percentage, nextState, normalizedProjectId]
  );
}

async function ensureClientLead(connection, {
  fullName,
  email,
  phone,
  companyName,
}) {
  const normalizedEmail = String(email || "").trim().toLowerCase();
  const normalizedName = String(fullName || "").trim();
  const normalizedPhone = String(phone || "").trim() || null;
  const normalizedCompanyName = String(companyName || "").trim() || null;

  if (!normalizedName || !normalizedEmail) {
    throw new Error("La solicitud requiere nombre y correo.");
  }

  let companyId = null;
  if (normalizedCompanyName) {
    const [companyRows] = await connection.query(
      "SELECT id_empresa FROM empresas WHERE nombre_empresa = ? LIMIT 1",
      [normalizedCompanyName]
    );

    if (companyRows[0]) {
      companyId = companyRows[0].id_empresa;
    } else {
      const [companyResult] = await connection.query(
        `
        INSERT INTO empresas (nombre_empresa)
        VALUES (?)
        `,
        [normalizedCompanyName]
      );
      companyId = companyResult.insertId;
    }
  }

  const [clientRows] = await connection.query(
    `
    SELECT c.id_cliente, u.id_usuario
    FROM clientes c
    INNER JOIN usuarios u ON u.id_usuario = c.id_usuario
    WHERE u.correo = ?
    LIMIT 1
    `,
    [normalizedEmail]
  );

  let userId = null;
  let clientId = null;

  if (clientRows[0]) {
    userId = clientRows[0].id_usuario;
    clientId = clientRows[0].id_cliente;

    await connection.query(
      `
      UPDATE usuarios
      SET nombre_completo = ?, telefono = COALESCE(?, telefono), activo = 1
      WHERE id_usuario = ?
      `,
      [normalizedName, normalizedPhone, userId]
    );

    if (companyId) {
      await connection.query(
        "UPDATE clientes SET id_empresa = ? WHERE id_cliente = ?",
        [companyId, clientId]
      );
    }
  } else {
    const username = buildClientUsername(normalizedName, normalizedEmail);
    const [userResult] = await connection.query(
      `
      INSERT INTO usuarios
        (username, nombre_completo, correo, telefono, password_hash, tipo_usuario, activo)
      VALUES (?, ?, ?, ?, ?, 'cliente', 1)
      `,
      [
        username,
        normalizedName,
        normalizedEmail,
        normalizedPhone,
        "temporal-zonapark",
      ]
    );
    userId = userResult.insertId;

    const [clientResult] = await connection.query(
      `
      INSERT INTO clientes (id_usuario, id_empresa, codigo_cliente, notas)
      VALUES (?, ?, ?, NULL)
      `,
      [userId, companyId, buildCode("CLI")]
    );
    clientId = clientResult.insertId;
  }

  return { userId, clientId, companyId };
}

async function deleteProjectCascade(connection, projectId) {
  const normalizedProjectId = Number(projectId || 0);
  if (!normalizedProjectId) return;

  const [imageRows] = await connection.query(
    `
    SELECT url_imagen
    FROM imagenes
    WHERE id_proyecto = ?
    `,
    [normalizedProjectId]
  );

  await connection.query("DELETE FROM imagenes WHERE id_proyecto = ?", [
    normalizedProjectId,
  ]);
  await connection.query(
    "DELETE FROM seguimiento_proyecto WHERE id_proyecto = ?",
    [normalizedProjectId]
  );
  await connection.query(
    "DELETE FROM proyecto_empleados WHERE id_proyecto = ?",
    [normalizedProjectId]
  );
  await connection.query(
    "DELETE FROM proyecto_servicios WHERE id_proyecto = ?",
    [normalizedProjectId]
  );
  await connection.query("DELETE FROM notificaciones WHERE id_proyecto = ?", [
    normalizedProjectId,
  ]);
  await connection.query("DELETE FROM proyectos WHERE id_proyecto = ?", [
    normalizedProjectId,
  ]);

  for (const image of imageRows) {
    const relativePath = String(image.url_imagen || "");
    if (!relativePath) continue;
    const absolutePath = path.join(__dirname, relativePath);
    if (fs.existsSync(absolutePath)) {
      fs.unlinkSync(absolutePath);
    }
  }
}

function isAdminRequestNotification(row) {
  const title = String(row?.titulo || "");
  return title === "Solicitud de plan" || title === "Solicitud de compra";
}

app.get("/api/prueba", async (req, res) => {
  try {
    const connection = await pool.getConnection();
    await connection.ping();
    connection.release();
    res.json({ mensaje: "Servidor y MySQL funcionando correctamente" });
  } catch (error) {
    sendError(res, error, "No se pudo verificar la conexion.");
  }
});

app.get("/api/catalogo/servicios", async (req, res) => {
  try {
    const [rows] = await pool.query(
      "SELECT id_servicio, nombre_servicio FROM servicios WHERE activo = 1 ORDER BY nombre_servicio ASC"
    );
    res.json(rows);
  } catch (error) {
    sendError(res, error);
  }
});

app.get("/api/admin/equipos", async (req, res) => {
  res.json(
    defaultTeams.map((team) => ({
      key: team.key,
      name: team.name,
    }))
  );
});

app.get("/api/catalogo/planes", async (req, res) => {
  try {
    const [rows] = await pool.query(
      "SELECT id_plan, nombre_plan FROM planes WHERE activo = 1 ORDER BY nombre_plan ASC"
    );
    res.json(rows);
  } catch (error) {
    sendError(res, error);
  }
});

app.get("/api/admin/empleados", async (req, res) => {
  let connection;
  try {
    connection = await pool.getConnection();
    await ensureDefaultEmployees(connection);

    const [rows] = await pool.query(
      `
      SELECT
        e.id_empleado,
        u.nombre_completo,
        e.cargo,
        e.departamento
      FROM empleados e
      INNER JOIN usuarios u ON u.id_usuario = e.id_usuario
      WHERE u.activo = 1
      ORDER BY u.nombre_completo ASC
      `
    );
    res.json(rows);
  } catch (error) {
    sendError(res, error);
  } finally {
    connection?.release();
  }
});

app.get("/api/admin/resumen", async (req, res) => {
  try {
    const [[proyectos]] = await pool.query(
      "SELECT COUNT(*) AS total FROM proyectos WHERE estado <> 'cancelado'"
    );
    const [[clientes]] = await pool.query(
      "SELECT COUNT(*) AS total FROM clientes"
    );
    const [[servicios]] = await pool.query(
      "SELECT COUNT(*) AS total FROM proyecto_servicios WHERE estado <> 'cancelado'"
    );
    const [[notificaciones]] = await pool.query(
      "SELECT COUNT(*) AS total FROM notificaciones WHERE leida = 0"
    );
    const [[seguimientos]] = await pool.query(
      "SELECT COUNT(*) AS total FROM seguimiento_proyecto"
    );
    const [[imagenes]] = await pool.query(
      "SELECT COUNT(*) AS total FROM imagenes"
    );
    const [[empleados]] = await pool.query(
      `
      SELECT COUNT(*) AS total
      FROM empleados e
      INNER JOIN usuarios u ON u.id_usuario = e.id_usuario
      WHERE u.activo = 1
      `
    );
    const [recentProjects] = await pool.query(
      `
      SELECT
        p.codigo_proyecto,
        p.nombre_proyecto,
        p.estado,
        u.nombre_completo AS cliente_nombre,
        p.fecha_creacion AS fecha
      FROM proyectos p
      INNER JOIN clientes c ON c.id_cliente = p.id_cliente
      INNER JOIN usuarios u ON u.id_usuario = c.id_usuario
      ORDER BY p.fecha_creacion DESC
      LIMIT 5
      `
    );
    const [recentTimeline] = await pool.query(
      `
      SELECT
        sp.titulo,
        sp.estado,
        p.codigo_proyecto,
        sp.fecha_evento AS fecha
      FROM seguimiento_proyecto sp
      INNER JOIN proyectos p ON p.id_proyecto = sp.id_proyecto
      ORDER BY sp.fecha_evento DESC
      LIMIT 5
      `
    );
    const [recentImages] = await pool.query(
      `
      SELECT
        i.descripcion,
        p.codigo_proyecto,
        i.fecha
      FROM imagenes i
      INNER JOIN proyectos p ON p.id_proyecto = i.id_proyecto
      ORDER BY i.fecha DESC
      LIMIT 5
      `
    );
    const [recentNotifications] = await pool.query(
      `
      SELECT
        titulo,
        mensaje,
        tipo,
        fecha_creacion AS fecha
      FROM notificaciones
      ORDER BY fecha_creacion DESC
      LIMIT 5
      `
    );

    const activityFeed = [
      ...recentProjects.map((item) => ({
        type: "project",
        title: `Proyecto ${item.codigo_proyecto}`,
        detail: `${item.nombre_proyecto} para ${item.cliente_nombre}`,
        status: item.estado,
        date: item.fecha,
      })),
      ...recentTimeline.map((item) => ({
        type: "timeline",
        title: item.titulo,
        detail: `Etapa registrada en ${item.codigo_proyecto}`,
        status: item.estado,
        date: item.fecha,
      })),
      ...recentImages.map((item) => ({
        type: "image",
        title: item.descripcion || "Nueva imagen subida",
        detail: `Galeria actualizada en ${item.codigo_proyecto}`,
        status: "completado",
        date: item.fecha,
      })),
      ...recentNotifications.map((item) => ({
        type: "notification",
        title: item.titulo,
        detail: item.mensaje,
        status: item.tipo,
        date: item.fecha,
      })),
    ]
      .sort((a, b) => new Date(b.date) - new Date(a.date))
      .slice(0, 10);

    res.json({
      proyectosActivos: proyectos.total || 0,
      clientesRegistrados: clientes.total || 0,
      serviciosAbiertos: servicios.total || 0,
      notificaciones: notificaciones.total || 0,
      seguimientos: seguimientos.total || 0,
      imagenes: imagenes.total || 0,
      empleadosActivos: empleados.total || 0,
      proyectosRecientes: recentProjects,
      actividadReciente: activityFeed,
    });
  } catch (error) {
    sendError(res, error);
  }
});

app.get("/api/admin/clientes", async (req, res) => {
  try {
    const [rows] = await pool.query(
      `
      SELECT
        c.id_cliente,
        c.codigo_cliente,
        u.nombre_completo,
        u.correo,
        u.telefono,
        e.nombre_empresa,
        u.activo
      FROM clientes c
      INNER JOIN usuarios u ON u.id_usuario = c.id_usuario
      LEFT JOIN empresas e ON e.id_empresa = c.id_empresa
      ORDER BY c.id_cliente DESC
      `
    );
    res.json(rows);
  } catch (error) {
    sendError(res, error);
  }
});

app.patch("/api/admin/clientes/:clientId/estado", async (req, res) => {
  const clientId = Number(req.params.clientId || 0);
  if (!clientId) {
    return res.status(400).json({ error: "Cliente invalido." });
  }

  const activo = normalizeBool(req.body?.activo);

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const [[clientRow]] = await connection.query(
      `
      SELECT id_usuario
      FROM clientes
      WHERE id_cliente = ?
      LIMIT 1
      `,
      [clientId]
    );

    if (!clientRow) {
      await connection.rollback();
      return res.status(404).json({ error: "Cliente no encontrado." });
    }

    await connection.query(
      "UPDATE usuarios SET activo = ? WHERE id_usuario = ?",
      [activo ? 1 : 0, clientRow.id_usuario]
    );
    await connection.query(
      "UPDATE proyectos SET visible_cliente = ? WHERE id_cliente = ?",
      [activo ? 1 : 0, clientId]
    );

    await connection.commit();
    res.json({
      message: activo
        ? "Cliente habilitado correctamente."
        : "Cliente inhabilitado correctamente.",
    });
  } catch (error) {
    await connection.rollback();
    sendError(res, error);
  } finally {
    connection.release();
  }
});

app.delete("/api/admin/clientes/:clientId/permanente", async (req, res) => {
  const clientId = Number(req.params.clientId || 0);
  if (!clientId) {
    return res.status(400).json({ error: "Cliente invalido." });
  }

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const [[clientRow]] = await connection.query(
      `
      SELECT id_usuario
      FROM clientes
      WHERE id_cliente = ?
      LIMIT 1
      `,
      [clientId]
    );

    if (!clientRow) {
      await connection.rollback();
      return res.status(404).json({ error: "Cliente no encontrado." });
    }

    const [projectRows] = await connection.query(
      `
      SELECT id_proyecto
      FROM proyectos
      WHERE id_cliente = ?
      `,
      [clientId]
    );

    for (const project of projectRows) {
      await deleteProjectCascade(connection, project.id_proyecto);
    }

    await connection.query("DELETE FROM contratos WHERE id_cliente = ?", [
      clientId,
    ]);
    await connection.query("DELETE FROM clientes_planes WHERE id_cliente = ?", [
      clientId,
    ]);
    await connection.query("DELETE FROM diagnosticos WHERE id_usuario = ?", [
      clientRow.id_usuario,
    ]);
    await connection.query("DELETE FROM notificaciones WHERE id_usuario = ?", [
      clientRow.id_usuario,
    ]);
    await connection.query("DELETE FROM clientes WHERE id_cliente = ?", [
      clientId,
    ]);
    await connection.query("DELETE FROM usuarios WHERE id_usuario = ?", [
      clientRow.id_usuario,
    ]);

    await connection.commit();
    res.json({ message: "Cliente y registros asociados eliminados correctamente." });
  } catch (error) {
    await connection.rollback();
    sendError(res, error);
  } finally {
    connection.release();
  }
});

app.get("/api/admin/proyectos/opciones", async (req, res) => {
  try {
    const [rows] = await pool.query(
      `
      SELECT
        p.id_proyecto,
        p.nombre_proyecto,
        p.codigo_proyecto
      FROM proyectos p
      INNER JOIN clientes c ON c.id_cliente = p.id_cliente
      INNER JOIN usuarios u ON u.id_usuario = c.id_usuario
      WHERE u.activo = 1
      ORDER BY p.id_proyecto DESC
      `
    );
    res.json(rows);
  } catch (error) {
    sendError(res, error);
  }
});

app.get("/api/admin/proyectos", async (req, res) => {
  try {
    const [rows] = await pool.query(
      `
      SELECT
        p.id_proyecto,
        p.nombre_proyecto,
        p.codigo_proyecto,
        p.estado,
        p.porcentaje_avance,
        u.nombre_completo AS cliente_nombre,
        GROUP_CONCAT(DISTINCT s.nombre_servicio ORDER BY s.nombre_servicio SEPARATOR ', ') AS servicios,
        COALESCE(GROUP_CONCAT(DISTINCT pe.rol_en_proyecto ORDER BY pe.rol_en_proyecto SEPARATOR ', '), 'Sin asignar') AS equipo
      FROM proyectos p
      INNER JOIN clientes c ON c.id_cliente = p.id_cliente
      INNER JOIN usuarios u ON u.id_usuario = c.id_usuario
      LEFT JOIN proyecto_servicios ps ON ps.id_proyecto = p.id_proyecto
      LEFT JOIN servicios s ON s.id_servicio = ps.id_servicio
      LEFT JOIN proyecto_empleados pe ON pe.id_proyecto = p.id_proyecto
      WHERE u.activo = 1
      GROUP BY p.id_proyecto, p.nombre_proyecto, p.codigo_proyecto, p.estado, p.porcentaje_avance, u.nombre_completo
      ORDER BY p.id_proyecto DESC
      `
    );
    res.json(rows);
  } catch (error) {
    sendError(res, error);
  }
});

app.post("/api/admin/proyectos", async (req, res) => {
  const {
    clientFullName,
    clientEmail,
    clientPhone,
    companyName,
    companyPhone,
    companyAddress,
    companyEmail,
    serviceId,
    serviceIds,
    planId,
    projectName,
    projectCode,
    projectDescription,
    projectState,
    areaTotal,
    startDate,
    estimatedEndDate,
    visibleToClient,
    contractType,
    observations,
    employeeIds,
    teamKey,
  } = req.body;

  const normalizedServiceIds = Array.isArray(serviceIds)
    ? serviceIds.map((item) => Number(item)).filter(Boolean)
    : [Number(serviceId)].filter(Boolean);

  if (
    !clientFullName ||
    !clientEmail ||
    !normalizedServiceIds.length ||
    !projectName ||
    !projectCode
  ) {
    return res.status(400).json({
      error:
        "Completa nombre del cliente, correo, al menos un servicio, nombre y codigo del proyecto.",
    });
  }

  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    let companyId = null;
    if (companyName) {
      const [companyRows] = await connection.query(
        "SELECT id_empresa FROM empresas WHERE nombre_empresa = ? LIMIT 1",
        [companyName]
      );

      if (companyRows[0]) {
        companyId = companyRows[0].id_empresa;
      } else {
        const [companyResult] = await connection.query(
          `
          INSERT INTO empresas (nombre_empresa, telefono, direccion, correo_empresa)
          VALUES (?, ?, ?, ?)
          `,
          [companyName, companyPhone || null, companyAddress || null, companyEmail || null]
        );
        companyId = companyResult.insertId;
      }
    }

    let userId = null;
    let clientId = null;
    const [existingClientRows] = await connection.query(
      `
      SELECT c.id_cliente, u.id_usuario
      FROM clientes c
      INNER JOIN usuarios u ON u.id_usuario = c.id_usuario
      WHERE u.correo = ?
      LIMIT 1
      `,
      [clientEmail]
    );

    if (existingClientRows[0]) {
      userId = existingClientRows[0].id_usuario;
      clientId = existingClientRows[0].id_cliente;

      await connection.query(
        `
        UPDATE usuarios
        SET nombre_completo = ?, telefono = COALESCE(?, telefono)
        WHERE id_usuario = ?
        `,
        [clientFullName, clientPhone || null, userId]
      );

      if (companyId) {
        await connection.query(
          "UPDATE clientes SET id_empresa = ? WHERE id_cliente = ?",
          [companyId, clientId]
        );
      }
    } else {
      const username = buildClientUsername(clientFullName, clientEmail);
      const [userResult] = await connection.query(
        `
        INSERT INTO usuarios
          (username, nombre_completo, correo, telefono, password_hash, tipo_usuario)
        VALUES (?, ?, ?, ?, ?, 'cliente')
        `,
        [username, clientFullName, clientEmail, clientPhone || null, "temporal-zonapark"]
      );
      userId = userResult.insertId;

      const [clientResult] = await connection.query(
        `
        INSERT INTO clientes (id_usuario, id_empresa, codigo_cliente, notas)
        VALUES (?, ?, ?, ?)
        `,
        [userId, companyId, buildCode("CLI"), observations || null]
      );
      clientId = clientResult.insertId;
    }

    const employeeId = await getDefaultEmployeeId(connection);
    const resolvedTeam = await resolveTeamMembers(connection, teamKey);
    const contractCode = `CTR-${projectCode}`;
    const [contractResult] = await connection.query(
      `
      INSERT INTO contratos
        (id_cliente, id_plan, codigo_contrato, tipo_contrato, estado, observaciones, creado_por)
      VALUES (?, ?, ?, ?, 'aprobado', ?, ?)
      `,
      [
        clientId,
        planId || null,
        contractCode,
        contractType || (planId ? "mixto" : "servicio"),
        observations || null,
        employeeId,
      ]
    );

    const [projectResult] = await connection.query(
      `
      INSERT INTO proyectos
        (
          id_cliente,
          id_contrato,
          nombre_proyecto,
          codigo_proyecto,
          descripcion,
          estado,
          porcentaje_avance,
          area_total,
          fecha_inicio,
          fecha_fin_estimada,
          visible_cliente
        )
      VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?)
      `,
      [
        clientId,
        contractResult.insertId,
        projectName,
        projectCode,
        projectDescription || null,
        projectState || "pendiente",
        areaTotal || null,
        startDate || null,
        estimatedEndDate || null,
        normalizeBool(visibleToClient) ? 1 : 0,
      ]
    );

    for (const currentServiceId of normalizedServiceIds) {
      await connection.query(
        `
        INSERT INTO proyecto_servicios (id_proyecto, id_servicio, estado, notas)
        VALUES (?, ?, ?, ?)
        `,
        [
          projectResult.insertId,
          currentServiceId,
          projectState === "terminado" ? "completado" : "pendiente",
          observations || null,
        ]
      );
    }

    if (planId) {
      await connection.query(
        `
        INSERT INTO clientes_planes (id_cliente, id_plan, estado, fecha_inicio)
        VALUES (?, ?, 'activo', CURDATE())
        `,
        [clientId, planId]
      );
    }

    const employeeIdsToAssign = resolvedTeam.employeeIds.length
      ? resolvedTeam.employeeIds
      : [employeeId].filter(Boolean);
    const teamLabel = resolvedTeam.team?.name || "Equipo asignado";

    for (const currentEmployeeId of employeeIdsToAssign) {
      await connection.query(
        `
        INSERT INTO proyecto_empleados (id_proyecto, id_empleado, rol_en_proyecto)
        VALUES (?, ?, ?)
        `,
        [projectResult.insertId, currentEmployeeId, teamLabel]
      );
    }

    await connection.query(
      `
      INSERT INTO notificaciones (id_usuario, id_proyecto, titulo, mensaje, tipo)
      VALUES (?, ?, ?, ?, 'aprobacion')
      `,
      [
        userId,
        projectResult.insertId,
        "Proyecto registrado",
        `Tu proyecto ${projectName} fue creado con el codigo ${projectCode}.`,
      ]
    );

    await connection.commit();
    res.status(201).json({
      message: "Proyecto creado correctamente.",
      projectId: projectResult.insertId,
      clientId,
    });
  } catch (error) {
    await connection.rollback();
    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({
        error: "Ya existe un registro con ese correo o codigo de proyecto.",
      });
    }
    sendError(res, error);
  } finally {
    connection.release();
  }
});

app.get("/api/admin/servicios-proyecto", async (req, res) => {
  try {
    const [rows] = await pool.query(
      `
      SELECT
        ps.id_proyecto_servicio,
        s.nombre_servicio,
        p.codigo_proyecto,
        p.nombre_proyecto,
        ps.estado,
        COALESCE(GROUP_CONCAT(DISTINCT pe.rol_en_proyecto ORDER BY pe.rol_en_proyecto SEPARATOR ', '), 'Sin asignar') AS responsables
      FROM proyecto_servicios ps
      INNER JOIN proyectos p ON p.id_proyecto = ps.id_proyecto
      INNER JOIN servicios s ON s.id_servicio = ps.id_servicio
      INNER JOIN clientes c ON c.id_cliente = p.id_cliente
      INNER JOIN usuarios u ON u.id_usuario = c.id_usuario
      LEFT JOIN proyecto_empleados pe ON pe.id_proyecto = p.id_proyecto
      WHERE ps.estado <> 'cancelado'
        AND u.activo = 1
      GROUP BY ps.id_proyecto_servicio, s.nombre_servicio, p.codigo_proyecto, p.nombre_proyecto, ps.estado
      ORDER BY ps.id_proyecto_servicio DESC
      `
    );
    res.json(rows);
  } catch (error) {
    sendError(res, error);
  }
});

app.delete("/api/admin/servicios-proyecto/:projectServiceId", async (req, res) => {
  const projectServiceId = Number(req.params.projectServiceId || 0);
  if (!projectServiceId) {
    return res.status(400).json({ error: "Servicio invalido." });
  }

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [[serviceRow]] = await connection.query(
      `
      SELECT id_proyecto
      FROM proyecto_servicios
      WHERE id_proyecto_servicio = ?
      LIMIT 1
      `,
      [projectServiceId]
    );

    if (!serviceRow) {
      await connection.rollback();
      return res.status(404).json({ error: "Servicio no encontrado." });
    }

    await connection.query(
      "UPDATE proyecto_servicios SET estado = 'cancelado' WHERE id_proyecto_servicio = ?",
      [projectServiceId]
    );
    await syncProjectProgress(connection, serviceRow.id_proyecto);
    await connection.commit();
    res.json({ message: "Servicio cancelado correctamente." });
  } catch (error) {
    await connection.rollback();
    sendError(res, error);
  } finally {
    connection.release();
  }
});

app.get("/api/admin/timeline", async (req, res) => {
  const projectId = Number(req.query.projectId || 0);
  if (!projectId) {
    return res.json([]);
  }

  try {
    const [rows] = await pool.query(
      `
      SELECT
        id_seguimiento,
        titulo,
        descripcion,
        estado,
        orden_etapa,
        fotos_count,
        visible_cliente,
        fecha_evento
      FROM seguimiento_proyecto
      WHERE id_proyecto = ?
      ORDER BY orden_etapa ASC, fecha_evento ASC
      `,
      [projectId]
    );
    res.json(rows);
  } catch (error) {
    sendError(res, error);
  }
});

app.post("/api/admin/timeline", async (req, res) => {
  const {
    projectId,
    title,
    description,
    status,
    order,
    visibleToClient,
  } = req.body;

  if (!projectId || !title) {
    return res.status(400).json({
      error: "Selecciona un proyecto y escribe el titulo de la etapa.",
    });
  }

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const employeeId = await getDefaultEmployeeId(connection);

    const [result] = await connection.query(
      `
      INSERT INTO seguimiento_proyecto
        (id_proyecto, titulo, descripcion, estado, orden_etapa, visible_cliente, creado_por)
      VALUES (?, ?, ?, ?, ?, ?, ?)
      `,
      [
        projectId,
        title,
        description || null,
        status || "pendiente",
        Number(order) || 1,
        normalizeBool(visibleToClient) ? 1 : 0,
        employeeId,
      ]
    );

    await syncProjectProgress(connection, projectId);

    const [[projectOwner]] = await connection.query(
      `
      SELECT c.id_usuario
      FROM proyectos p
      INNER JOIN clientes c ON c.id_cliente = p.id_cliente
      WHERE p.id_proyecto = ?
      `,
      [projectId]
    );

    if (projectOwner?.id_usuario) {
      await connection.query(
        `
        INSERT INTO notificaciones (id_usuario, id_proyecto, titulo, mensaje, tipo)
        VALUES (?, ?, ?, ?, 'avance')
        `,
        [
          projectOwner.id_usuario,
          projectId,
          "La linea de tiempo se actualizo",
          `Se agrego la etapa "${title}" al progreso de tu proyecto.`,
        ]
      );
    }

    await connection.commit();
    res.status(201).json({
      message: "Etapa guardada correctamente.",
      trackingId: result.insertId,
    });
  } catch (error) {
    await connection.rollback();
    sendError(res, error);
  } finally {
    connection.release();
  }
});

app.get("/api/admin/galeria", async (req, res) => {
  const projectId = Number(req.query.projectId || 0);

  try {
    let query = `
      SELECT
        id_imagen,
        id_proyecto,
        id_seguimiento,
        url_imagen,
        descripcion,
        visible_cliente,
        fecha
      FROM imagenes
    `;
    const params = [];

    if (projectId) {
      query += " WHERE id_proyecto = ?";
      params.push(projectId);
    }

    query += " ORDER BY id_imagen DESC";
    const [rows] = await pool.query(query, params);
    res.json(rows);
  } catch (error) {
    sendError(res, error);
  }
});

app.post("/api/admin/galeria", async (req, res) => {
  const {
    projectId,
    trackingId,
    description,
    visibleToClient,
    dataUrl,
    fileName,
  } = req.body;

  if (!projectId || !dataUrl) {
    return res.status(400).json({
      error: "Selecciona un proyecto y adjunta una imagen.",
    });
  }

  const parsedFile = parseDataUrl(dataUrl);
  if (!parsedFile) {
    return res.status(400).json({
      error: "La imagen no tiene un formato valido.",
    });
  }

  const extension = path.extname(fileName || "") || getExtensionFromMime(parsedFile.mimeType);
  const finalName = `${Date.now()}-${escapeForFilename(path.basename(fileName || "imagen", extension))}${extension}`;
  const filePath = path.join(uploadsDir, finalName);
  const relativePath = `uploads/proyectos/${finalName}`.replace(/\\/g, "/");

  const connection = await pool.getConnection();
  try {
    fs.writeFileSync(filePath, parsedFile.buffer);
    await connection.beginTransaction();
    let normalizedTrackingId = Number(trackingId || 0) || null;

    if (normalizedTrackingId) {
      const [[trackingRow]] = await connection.query(
        `
        SELECT id_seguimiento
        FROM seguimiento_proyecto
        WHERE id_seguimiento = ? AND id_proyecto = ?
        `,
        [normalizedTrackingId, projectId]
      );

      if (!trackingRow) {
        normalizedTrackingId = null;
      }
    }

    const [[projectOwner]] = await connection.query(
      `
      SELECT c.id_usuario
      FROM proyectos p
      INNER JOIN clientes c ON c.id_cliente = p.id_cliente
      WHERE p.id_proyecto = ?
      `,
      [projectId]
    );

    const [result] = await connection.query(
      `
      INSERT INTO imagenes
        (id_proyecto, id_seguimiento, id_usuario, url_imagen, tipo, descripcion, visible_cliente)
      VALUES (?, ?, ?, ?, 'progreso', ?, ?)
      `,
      [
        projectId,
        normalizedTrackingId,
        projectOwner?.id_usuario || null,
        relativePath,
        description || null,
        normalizeBool(visibleToClient) ? 1 : 0,
      ]
    );

    if (normalizedTrackingId) {
      await connection.query(
        `
        UPDATE seguimiento_proyecto
        SET fotos_count = (
          SELECT COUNT(*)
          FROM imagenes
          WHERE id_seguimiento = ?
        )
        WHERE id_seguimiento = ?
        `,
        [normalizedTrackingId, normalizedTrackingId]
      );
    }

    await syncProjectProgress(connection, projectId);

    if (projectOwner?.id_usuario) {
      await connection.query(
        `
        INSERT INTO notificaciones (id_usuario, id_proyecto, titulo, mensaje, tipo)
        VALUES (?, ?, ?, ?, 'avance')
        `,
        [
          projectOwner.id_usuario,
          projectId,
          "La galeria se actualizo",
          "Se agrego una nueva imagen de avance a tu proyecto.",
        ]
      );
    }

    await connection.commit();
    res.status(201).json({
      message: "Imagen subida correctamente.",
      imageId: result.insertId,
      imageUrl: relativePath,
    });
  } catch (error) {
    await connection.rollback();
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
    sendError(res, error);
  } finally {
    connection.release();
  }
});

app.get("/api/admin/notificaciones", async (req, res) => {
  try {
    const [rows] = await pool.query(
      `
      SELECT
        n.id_notificacion,
        n.titulo,
        n.mensaje,
        n.tipo,
        n.leida,
        n.fecha_creacion,
        p.codigo_proyecto,
        u.nombre_completo,
        u.correo
      FROM notificaciones n
      INNER JOIN usuarios u ON u.id_usuario = n.id_usuario
      LEFT JOIN proyectos p ON p.id_proyecto = n.id_proyecto
      WHERE
        (
          n.titulo = 'Solicitud de plan'
          OR n.titulo = 'Solicitud de compra'
          OR n.titulo = 'Solicitud aprobada'
          OR n.titulo = 'Solicitud rechazada'
        )
      ORDER BY n.id_notificacion DESC
      `
    );
    res.json(
      rows.map((row) => ({
        ...row,
        es_solicitud:
          row.titulo === "Solicitud de plan" ||
          row.titulo === "Solicitud de compra",
        solicitud_tipo:
          row.titulo === "Solicitud de plan"
            ? "plan"
            : row.titulo === "Solicitud de compra"
            ? "compra"
            : "respuesta",
        procesada: Boolean(row.leida),
      }))
    );
  } catch (error) {
    sendError(res, error);
  }
});

app.get("/api/admin/notificaciones/resumen", async (req, res) => {
  try {
    const [[row]] = await pool.query(
      `
      SELECT COUNT(*) AS total
      FROM notificaciones
      WHERE
        (
          titulo = 'Solicitud de plan'
          OR titulo = 'Solicitud de compra'
        )
        AND leida = 0
      `
    );
    res.json({ pendientes: Number(row?.total || 0) });
  } catch (error) {
    sendError(res, error);
  }
});

app.post("/api/admin/notificaciones/:notificationId/decision", async (req, res) => {
  const notificationId = Number(req.params.notificationId || 0);
  const decision = String(req.body?.decision || "").toLowerCase();

  if (!notificationId || !["aprobar", "rechazar"].includes(decision)) {
    return res.status(400).json({ error: "Decision invalida." });
  }

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const [[notificationRow]] = await connection.query(
      `
      SELECT id_notificacion, id_usuario, titulo, mensaje, leida
      FROM notificaciones
      WHERE id_notificacion = ?
      LIMIT 1
      `,
      [notificationId]
    );

    if (!notificationRow || !isAdminRequestNotification(notificationRow)) {
      await connection.rollback();
      return res.status(404).json({ error: "Solicitud no encontrada." });
    }

    if (Number(notificationRow.leida) === 1) {
      await connection.rollback();
      return res.status(409).json({ error: "La solicitud ya fue procesada." });
    }

    await connection.query(
      "UPDATE notificaciones SET leida = 1 WHERE id_notificacion = ?",
      [notificationId]
    );

    const tipoSolicitud =
      notificationRow.titulo === "Solicitud de plan"
        ? "plan"
        : "compra";
    const tituloRespuesta =
      decision === "aprobar" ? "Solicitud aprobada" : "Solicitud rechazada";
    const mensajeRespuesta =
      decision === "aprobar"
        ? `Tu solicitud de ${tipoSolicitud} fue aprobada por el equipo de ZonaPark.`
        : `Tu solicitud de ${tipoSolicitud} fue rechazada por el equipo de ZonaPark.`;

    await connection.query(
      `
      INSERT INTO notificaciones (id_usuario, id_proyecto, titulo, mensaje, tipo, leida)
      VALUES (?, NULL, ?, ?, 'aprobacion', 0)
      `,
      [notificationRow.id_usuario, tituloRespuesta, mensajeRespuesta]
    );

    await connection.commit();
    res.json({ message: "Solicitud procesada correctamente." });
  } catch (error) {
    await connection.rollback();
    sendError(res, error);
  } finally {
    connection.release();
  }
});

app.delete("/api/admin/notificaciones/:notificationId", async (req, res) => {
  const notificationId = Number(req.params.notificationId || 0);
  if (!notificationId) {
    return res.status(400).json({ error: "Notificacion invalida." });
  }

  try {
    await pool.query("DELETE FROM notificaciones WHERE id_notificacion = ?", [
      notificationId,
    ]);
    res.json({ message: "Notificacion eliminada correctamente." });
  } catch (error) {
    sendError(res, error);
  }
});

app.delete("/api/admin/notificaciones", async (req, res) => {
  const ids = Array.isArray(req.body?.ids)
    ? req.body.ids.map((item) => Number(item)).filter(Boolean)
    : [];

  try {
    if (ids.length) {
      await pool.query(
        `DELETE FROM notificaciones WHERE id_notificacion IN (?)`,
        [ids]
      );
    } else {
      await pool.query(
        `
        DELETE FROM notificaciones
        WHERE
          titulo = 'Solicitud de plan'
          OR titulo = 'Solicitud de compra'
          OR titulo = 'Solicitud aprobada'
          OR titulo = 'Solicitud rechazada'
        `
      );
    }
    res.json({ message: "Notificaciones eliminadas correctamente." });
  } catch (error) {
    sendError(res, error);
  }
});

app.post("/api/solicitudes/plan", async (req, res) => {
  const {
    empresa,
    contacto,
    email,
    telefono,
    plan,
    comentarios,
  } = req.body;

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const { userId } = await ensureClientLead(connection, {
      fullName: contacto,
      email,
      phone: telefono,
      companyName: empresa,
    });

    await connection.query(
      `
      INSERT INTO notificaciones (id_usuario, id_proyecto, titulo, mensaje, tipo, leida)
      VALUES (?, NULL, 'Solicitud de plan', ?, 'plan', 0)
      `,
      [
        userId,
        `Plan solicitado: ${plan || "Sin definir"}\nEmpresa: ${empresa || "Sin empresa"}\nContacto: ${contacto || "Sin contacto"}\nCorreo: ${email || "Sin correo"}\nTelefono: ${telefono || "Sin telefono"}\nComentarios: ${comentarios || "Sin comentarios"}`,
      ]
    );

    await connection.commit();
    res.status(201).json({ message: "Solicitud de plan enviada correctamente." });
  } catch (error) {
    await connection.rollback();
    sendError(res, error);
  } finally {
    connection.release();
  }
});

app.post("/api/solicitudes/compra", async (req, res) => {
  const {
    nombre,
    correo,
    telefono,
    ciudad,
    direccion,
    referencia,
    items,
    total,
  } = req.body;

  const normalizedItems = Array.isArray(items) ? items : [];
  if (!nombre || !correo || !telefono || !normalizedItems.length) {
    return res.status(400).json({
      error: "La compra requiere cliente, contacto y al menos un producto.",
    });
  }

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const { userId } = await ensureClientLead(connection, {
      fullName: nombre,
      email: correo,
      phone: telefono,
      companyName: null,
    });

    const resumenItems = normalizedItems
      .map(
        (item) =>
          `${item.name || "Producto"} x${Number(item.quantity || 0)} - RD$${Number(
            item.price || 0
          )}`
      )
      .join("; ");

    await connection.query(
      `
      INSERT INTO notificaciones (id_usuario, id_proyecto, titulo, mensaje, tipo, leida)
      VALUES (?, NULL, 'Solicitud de compra', ?, 'general', 0)
      `,
      [
        userId,
        `Cliente: ${nombre}\nCorreo: ${correo}\nTelefono: ${telefono}\nCiudad: ${ciudad || "Sin ciudad"}\nDireccion: ${direccion || "Sin direccion"}\nReferencia: ${referencia || "Sin referencia"}\nProductos: ${resumenItems}\nTotal estimado: RD$${Number(total || 0)}`,
      ]
    );

    await connection.commit();
    res.status(201).json({ message: "Solicitud de compra enviada correctamente." });
  } catch (error) {
    await connection.rollback();
    sendError(res, error);
  } finally {
    connection.release();
  }
});

app.get("/api/clientes/proyecto-activo", async (req, res) => {
  const projectCode = String(req.query.codigo || req.query.projectCode || "")
    .trim()
    .toUpperCase();

  if (!projectCode) {
    return res.status(400).json({
      error: "Debes indicar el codigo del proyecto.",
    });
  }

  try {
    const [projectRows] = await pool.query(
      `
      SELECT
        p.id_proyecto,
        p.nombre_proyecto,
        p.codigo_proyecto,
        p.estado,
        p.porcentaje_avance,
        p.area_total,
        DATE_FORMAT(p.fecha_inicio, '%e/%c/%Y') AS fecha_inicio,
        DATE_FORMAT(p.fecha_fin_estimada, '%e/%c/%Y') AS fecha_fin_estimada,
        u.nombre_completo AS cliente_nombre,
        u.correo,
        u.username,
        u.foto_perfil,
        e.nombre_empresa,
        (
          SELECT COUNT(*)
          FROM proyecto_empleados pe
          WHERE pe.id_proyecto = p.id_proyecto
        ) AS empleados_asignados,
        (
          SELECT COUNT(*)
          FROM proyecto_servicios ps
          WHERE ps.id_proyecto = p.id_proyecto
            AND ps.estado <> 'cancelado'
        ) AS servicios_activos,
        (
          SELECT COUNT(*)
          FROM seguimiento_proyecto sp
          WHERE sp.id_proyecto = p.id_proyecto
        ) AS total_etapas
      FROM proyectos p
      INNER JOIN clientes c ON c.id_cliente = p.id_cliente
      INNER JOIN usuarios u ON u.id_usuario = c.id_usuario
      LEFT JOIN empresas e ON e.id_empresa = c.id_empresa
      WHERE p.visible_cliente = 1
        AND UPPER(p.codigo_proyecto) = ?
      LIMIT 1
      `,
      [projectCode]
    );

    if (!projectRows[0]) {
      return res.status(404).json({
        error: "No encontramos un proyecto visible con ese codigo.",
      });
    }

    const project = projectRows[0];

    const [timeline] = await pool.query(
      `
      SELECT
        CASE
          WHEN orden_etapa IS NOT NULL THEN CONCAT('Dia ', orden_etapa)
          ELSE 'Etapa'
        END AS day,
        titulo AS title,
        descripcion,
        CASE
          WHEN estado = 'completado' THEN 'completed'
          WHEN estado = 'en_proceso' THEN 'active'
          ELSE 'pending'
        END AS status,
        fotos_count AS photos
      FROM seguimiento_proyecto
      WHERE id_proyecto = ? AND visible_cliente = 1
      ORDER BY orden_etapa ASC, fecha_evento ASC
      `,
      [project.id_proyecto]
    );

    const [gallery] = await pool.query(
      `
      SELECT
        url_imagen,
        descripcion,
        DATE_FORMAT(fecha, '%e/%c/%Y %H:%i') AS fecha,
        (
          SELECT titulo
          FROM seguimiento_proyecto sp
          WHERE sp.id_seguimiento = imagenes.id_seguimiento
          LIMIT 1
        ) AS etapa
      FROM imagenes
      WHERE id_proyecto = ? AND visible_cliente = 1
      ORDER BY id_imagen DESC
      `,
      [project.id_proyecto]
    );

    const [services] = await pool.query(
      `
      SELECT
        s.nombre_servicio AS name,
        CASE
          WHEN ps.estado = 'completado' THEN 'Completado'
          WHEN ps.estado = 'en_proceso' THEN 'En progreso'
          ELSE 'Pendiente'
        END AS status
      FROM proyecto_servicios ps
      INNER JOIN servicios s ON s.id_servicio = ps.id_servicio
      WHERE ps.id_proyecto = ? AND ps.estado <> 'cancelado'
      ORDER BY ps.id_proyecto_servicio ASC
      `,
      [project.id_proyecto]
    );
    const [teamMembers] = await pool.query(
      `
      SELECT
        u.nombre_completo AS name,
        e.cargo,
        e.departamento,
        pe.rol_en_proyecto
      FROM proyecto_empleados pe
      INNER JOIN empleados e ON e.id_empleado = pe.id_empleado
      INNER JOIN usuarios u ON u.id_usuario = e.id_usuario
      WHERE pe.id_proyecto = ?
      ORDER BY u.nombre_completo ASC
      `,
      [project.id_proyecto]
    );
    const [notifications] = await pool.query(
      `
      SELECT
        titulo,
        mensaje,
        tipo,
        DATE_FORMAT(fecha_creacion, '%e/%c/%Y %H:%i') AS fecha
      FROM notificaciones
      WHERE id_usuario = (
        SELECT c.id_usuario
        FROM proyectos p
        INNER JOIN clientes c ON c.id_cliente = p.id_cliente
        WHERE p.id_proyecto = ?
      )
      AND (id_proyecto = ? OR id_proyecto IS NULL)
      ORDER BY id_notificacion DESC
      LIMIT 10
      `,
      [project.id_proyecto, project.id_proyecto]
    );

    res.json({
      fullName: project.nombre_empresa || project.nombre_proyecto,
      email: project.correo,
      username: project.username,
      profilePhoto: project.foto_perfil || "",
      hasActiveProject: true,
      hasPlan: true,
      projectCode: project.codigo_proyecto,
      projectName: project.nombre_proyecto,
      projectStatus:
        project.estado === "en_proceso"
          ? "En progreso"
          : project.estado === "terminado"
          ? "Completado"
          : "Pendiente",
      progressPercent: Number(project.porcentaje_avance || 0),
      startDate: project.fecha_inicio || "",
      estimatedEndDate: project.fecha_fin_estimada || "",
      assignedTeam: Number(project.empleados_asignados || 0),
      activeServices: Number(project.servicios_activos || 0),
      daysElapsed: Math.max(Number(project.total_etapas || 0) - 1, 0),
      totalDays: Math.max(Number(project.total_etapas || 0), 0),
      areaTotal: project.area_total || "",
      clientName: project.cliente_nombre,
      warrantyCopy:
        "Este proyecto incluye 2 años de garantía en materiales y mano de obra. Las visitas de seguimiento se publicarán aquí conforme avance el servicio.",
      contractedServices: services,
      teamMembers,
      timeline,
      notifications,
      gallery: gallery.map((item) => ({
        src: item.url_imagen,
        caption: item.descripcion || item.etapa || "Registro visual del proyecto",
        date: item.fecha || "",
      })),
    });
  } catch (error) {
    sendError(res, error);
  }
});

app.listen(serverPort, async () => {
  try {
    const connection = await pool.getConnection();
    await ensureDefaultEmployees(connection);
    await connection.ping();
    connection.release();
    console.log("Conectado a ZonaParkDB");
  } catch (error) {
    console.error("Error conectando a MySQL:", error.message);
  }
  console.log(`Servidor en http://localhost:${serverPort}`);
});
