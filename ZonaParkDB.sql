CREATE DATABASE ZonaParkDB;
USE ZonaParkDB;

CREATE TABLE usuarios (
    id_usuario INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(50) NOT NULL UNIQUE,
    nombre_completo VARCHAR(100) NOT NULL,
    correo VARCHAR(100) NOT NULL UNIQUE,
    telefono VARCHAR(20),
    password_hash VARCHAR(255) NOT NULL,
    foto_perfil VARCHAR(255),
    tipo_usuario ENUM('cliente', 'empleado', 'admin') NOT NULL DEFAULT 'cliente',
    activo TINYINT(1) NOT NULL DEFAULT 1,
    fecha_registro TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE empresas (
    id_empresa INT AUTO_INCREMENT PRIMARY KEY,
    nombre_empresa VARCHAR(100) NOT NULL,
    telefono VARCHAR(20),
    direccion VARCHAR(255),
    correo_empresa VARCHAR(100)
);

CREATE TABLE clientes (
    id_cliente INT AUTO_INCREMENT PRIMARY KEY,
    id_usuario INT NOT NULL UNIQUE,
    id_empresa INT NULL,
    codigo_cliente VARCHAR(30) UNIQUE,
    notas TEXT,
    FOREIGN KEY (id_usuario) REFERENCES usuarios(id_usuario),
    FOREIGN KEY (id_empresa) REFERENCES empresas(id_empresa)
);

CREATE TABLE empleados (
    id_empleado INT AUTO_INCREMENT PRIMARY KEY,
    id_usuario INT NOT NULL UNIQUE,
    cargo VARCHAR(100) NOT NULL,
    departamento VARCHAR(100),
    FOREIGN KEY (id_usuario) REFERENCES usuarios(id_usuario)
);

CREATE TABLE servicios (
    id_servicio INT AUTO_INCREMENT PRIMARY KEY,
    nombre_servicio VARCHAR(100) NOT NULL,
    descripcion TEXT,
    precio_base DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    activo TINYINT(1) NOT NULL DEFAULT 1
);

CREATE TABLE planes (
    id_plan INT AUTO_INCREMENT PRIMARY KEY,
    nombre_plan VARCHAR(100) NOT NULL,
    descripcion TEXT,
    precio DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    duracion_meses INT,
    activo TINYINT(1) NOT NULL DEFAULT 1
);

CREATE TABLE contratos (
    id_contrato INT AUTO_INCREMENT PRIMARY KEY,
    id_cliente INT NOT NULL,
    id_plan INT NULL,
    codigo_contrato VARCHAR(40) NOT NULL UNIQUE,
    tipo_contrato ENUM('servicio', 'plan', 'mixto') NOT NULL DEFAULT 'servicio',
    estado ENUM('borrador', 'pendiente_aprobacion', 'aprobado', 'cancelado', 'cerrado') NOT NULL DEFAULT 'borrador',
    fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    fecha_aprobacion TIMESTAMP NULL,
    observaciones TEXT,
    creado_por INT NULL,
    FOREIGN KEY (id_cliente) REFERENCES clientes(id_cliente),
    FOREIGN KEY (id_plan) REFERENCES planes(id_plan),
    FOREIGN KEY (creado_por) REFERENCES empleados(id_empleado)
);

CREATE TABLE proyectos (
    id_proyecto INT AUTO_INCREMENT PRIMARY KEY,
    id_cliente INT NOT NULL,
    id_contrato INT NULL,
    nombre_proyecto VARCHAR(100) NOT NULL,
    codigo_proyecto VARCHAR(40) NOT NULL UNIQUE,
    descripcion TEXT,
    estado ENUM('pendiente', 'en_proceso', 'pausado', 'terminado', 'cancelado') NOT NULL DEFAULT 'pendiente',
    porcentaje_avance INT NOT NULL DEFAULT 0,
    area_total VARCHAR(50),
    fecha_inicio DATE NULL,
    fecha_fin_estimada DATE NULL,
    fecha_fin_real DATE NULL,
    visible_cliente TINYINT(1) NOT NULL DEFAULT 0,
    fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (id_cliente) REFERENCES clientes(id_cliente),
    FOREIGN KEY (id_contrato) REFERENCES contratos(id_contrato)
);

CREATE TABLE proyecto_servicios (
    id_proyecto_servicio INT AUTO_INCREMENT PRIMARY KEY,
    id_proyecto INT NOT NULL,
    id_servicio INT NOT NULL,
    estado ENUM('pendiente', 'en_proceso', 'completado', 'cancelado') NOT NULL DEFAULT 'pendiente',
    precio_acordado DECIMAL(10,2) DEFAULT 0.00,
    notas TEXT,
    FOREIGN KEY (id_proyecto) REFERENCES proyectos(id_proyecto),
    FOREIGN KEY (id_servicio) REFERENCES servicios(id_servicio)
);

CREATE TABLE proyecto_empleados (
    id_proyecto_empleado INT AUTO_INCREMENT PRIMARY KEY,
    id_proyecto INT NOT NULL,
    id_empleado INT NOT NULL,
    rol_en_proyecto VARCHAR(100),
    fecha_asignacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (id_proyecto) REFERENCES proyectos(id_proyecto),
    FOREIGN KEY (id_empleado) REFERENCES empleados(id_empleado)
);

CREATE TABLE seguimiento_proyecto (
    id_seguimiento INT AUTO_INCREMENT PRIMARY KEY,
    id_proyecto INT NOT NULL,
    titulo VARCHAR(120) NOT NULL,
    descripcion TEXT,
    estado ENUM('pendiente', 'en_proceso', 'completado') NOT NULL DEFAULT 'pendiente',
    orden_etapa INT NOT NULL DEFAULT 1,
    fotos_count INT NOT NULL DEFAULT 0,
    visible_cliente TINYINT(1) NOT NULL DEFAULT 1,
    fecha_evento TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    creado_por INT NULL,
    FOREIGN KEY (id_proyecto) REFERENCES proyectos(id_proyecto),
    FOREIGN KEY (creado_por) REFERENCES empleados(id_empleado)
);

CREATE TABLE imagenes (
    id_imagen INT AUTO_INCREMENT PRIMARY KEY,
    id_proyecto INT NULL,
    id_seguimiento INT NULL,
    id_usuario INT NULL,
    url_imagen VARCHAR(255) NOT NULL,
    tipo ENUM('diagnostico', 'progreso', 'perfil', 'evidencia') NOT NULL DEFAULT 'progreso',
    descripcion TEXT,
    visible_cliente TINYINT(1) NOT NULL DEFAULT 1,
    fecha TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (id_proyecto) REFERENCES proyectos(id_proyecto),
    FOREIGN KEY (id_seguimiento) REFERENCES seguimiento_proyecto(id_seguimiento),
    FOREIGN KEY (id_usuario) REFERENCES usuarios(id_usuario)
);

CREATE TABLE diagnosticos (
    id_diagnostico INT AUTO_INCREMENT PRIMARY KEY,
    id_usuario INT NOT NULL,
    problema_principal VARCHAR(255) NOT NULL,
    descripcion TEXT,
    nivel_riesgo VARCHAR(50),
    recomendaciones TEXT,
    fecha TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (id_usuario) REFERENCES usuarios(id_usuario)
);

CREATE TABLE notificaciones (
    id_notificacion INT AUTO_INCREMENT PRIMARY KEY,
    id_usuario INT NOT NULL,
    id_proyecto INT NULL,
    titulo VARCHAR(150) NOT NULL,
    mensaje TEXT NOT NULL,
    tipo ENUM('general', 'proyecto', 'plan', 'aprobacion', 'avance') NOT NULL DEFAULT 'general',
    leida TINYINT(1) NOT NULL DEFAULT 0,
    fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (id_usuario) REFERENCES usuarios(id_usuario),
    FOREIGN KEY (id_proyecto) REFERENCES proyectos(id_proyecto)
);

CREATE TABLE clientes_planes (
    id_cliente_plan INT AUTO_INCREMENT PRIMARY KEY,
    id_cliente INT NOT NULL,
    id_plan INT NOT NULL,
    estado ENUM('activo', 'pausado', 'cancelado', 'vencido') NOT NULL DEFAULT 'activo',
    fecha_inicio DATE,
    fecha_fin DATE,
    observaciones TEXT,
    FOREIGN KEY (id_cliente) REFERENCES clientes(id_cliente),
    FOREIGN KEY (id_plan) REFERENCES planes(id_plan)
);

INSERT INTO servicios (nombre_servicio, descripcion, precio_base) VALUES
('Reparacion de paños', 'Correccion y reparacion de areas danadas del parqueo.', 25000.00),
('Nivelacion de suelos', 'Relleno, compactacion y nivelacion de superficie.', 18000.00),
('Senalizacion termoplastica', 'Demarcacion de lineas, flechas y senales viales.', 32000.00);

INSERT INTO planes (nombre_plan, descripcion, precio, duracion_meses) VALUES
('Plan Basico', 'Mantenimiento preventivo esencial para parqueos pequenos.', 299.00, 12),
('Plan Profesional', 'Plan semestral con inspeccion y correcciones programadas.', 799.00, 12),
('Plan Premium', 'Cobertura integral con monitoreo y soporte prioritario.', 1499.00, 12);
