# TechRetail - Docker Swarm en AWS

TechRetail es una aplicacion web de comercio electronico desplegada como una arquitectura de microservicios sobre un cluster Docker Swarm en AWS EC2.

El proyecto usa Docker Stack para desplegar servicios distribuidos, replicas, red overlay, Docker Secrets, Docker Configs, volumen persistente y un visualizador grafico del cluster.

## Arquitectura General

La aplicacion se ejecuta sobre tres instancias EC2:

| Rol | Nombre | Funcion |
| --- | --- | --- |
| Manager | `techretail-manager` | Administra el cluster Swarm y coordina el despliegue |
| Worker | `techretail-worker1` | Ejecuta replicas de servicios |
| Worker | `techretail-worker2` | Ejecuta replicas de servicios |

El flujo principal es:

```text
Usuario
  |
  v
IP publica del nodo manager
  |
  v
Docker Swarm Routing Mesh
  |
  v
Servicio frontend Nginx
  |
  v
Servicio backend Node.js
  |
  +--> MySQL
  +--> Redis
```

Todos los servicios internos se comunican mediante la red overlay `techretail_net`.

## Servicios

| Servicio | Imagen | Funcion | Replicas |
| --- | --- | --- | --- |
| `frontend` | `nginx:alpine` | Sirve la pagina web de TechRetail | 3 iniciales, escalable |
| `backend` | `node:18-alpine` | API REST de la aplicacion | 2 |
| `database` | `mysql:8` | Base de datos principal | 1 |
| `cache` | `redis:7-alpine` | Cache interno para mejorar rendimiento | 1 |
| `visualizer` | `dockersamples/visualizer` | Vista grafica del cluster Swarm | 1 |

## Componentes Del Proyecto

```text
.
├── docker-compose.yml
├── index.html
├── nginx.conf
├── server.js
├── aws-user-data.sh
├── diagrama-flujo-techretail.html
└── README.md
```

### `docker-compose.yml`

Define el stack de Docker Swarm. Incluye servicios, replicas, red overlay, volumen, secrets, configs y politicas de reinicio.

### `index.html`

Pagina web del frontend. Es servida por Nginx dentro del servicio `frontend`.

### `nginx.conf`

Configuracion de Nginx. Permite servir el frontend y redirigir las peticiones `/api/` hacia el backend.

### `server.js`

Aplicacion backend en Node.js. Expone endpoints REST para validar el estado del sistema y consultar productos.

### `aws-user-data.sh`

Script base para preparar instancias EC2 con Docker.

### `diagrama-flujo-techretail.html`

Diagrama visual de la arquitectura y flujo del sistema.

## Backend Node.js

El backend se ejecuta con la imagen `node:18-alpine` y usa el archivo `server.js` como aplicacion principal.

Comando configurado en el stack:

```yaml
command: node /app/server.js
```

Endpoints disponibles:

| Metodo | Ruta | Descripcion |
| --- | --- | --- |
| `GET` | `/api/health` | Devuelve el estado del backend |
| `GET` | `/api/products` | Lista productos de ejemplo |
| `POST` | `/api/products` | Registra un producto en memoria |

Ejemplo de respuesta de `/api/health`:

```json
{
  "status": "ok",
  "service": "techretail-backend",
  "hostname": "container-id",
  "database": "database",
  "cache": "cache",
  "timestamp": "2026-05-03T01:41:43.004Z"
}
```

La respuesta muestra que el backend esta activo y que reconoce los nombres internos `database` y `cache`, resueltos mediante la red overlay de Docker Swarm.

## Frontend Nginx

El frontend se ejecuta con `nginx:alpine`.

Funciones principales:

- Servir `index.html`.
- Exponer la pagina web por el puerto `80`.
- Redirigir las llamadas `/api/` hacia el backend.
- Ejecutarse con multiples replicas para soportar escalado horizontal.

Acceso:

```text
http://IP_PUBLICA_MANAGER/
```

## Base De Datos MySQL

El servicio `database` usa la imagen `mysql:8`.

Configuracion principal:

- Base de datos: `techretail_db`
- Password root leida desde Docker Secret.
- Persistencia con volumen `db_data`.
- Ubicacion controlada con placement constraint en el nodo manager.

Fragmento relevante:

```yaml
database:
  image: mysql:8
  environment:
    MYSQL_ROOT_PASSWORD_FILE: /run/secrets/db_password
    MYSQL_DATABASE: techretail_db
  volumes:
    - db_data:/var/lib/mysql
```

## Cache Redis

El servicio `cache` usa `redis:7-alpine`.

Su funcion es representar una capa de cache interna dentro de la arquitectura. El backend reconoce este servicio mediante el nombre DNS interno `cache`.

## Docker Visualizer

El servicio `visualizer` permite observar graficamente como Swarm distribuye los contenedores entre los nodos.

Acceso:

```text
http://IP_PUBLICA_MANAGER:8090/
```

## Red Overlay

La red overlay permite que los servicios se comuniquen aunque esten ejecutandose en diferentes nodos del cluster.

Definicion:

```yaml
networks:
  techretail_net:
    driver: overlay
```

Verificacion:

```bash
docker network ls --filter driver=overlay
```

Resultado esperado:

```text
ingress
techretail_techretail_net
```

## Docker Secrets

El proyecto usa Docker Secrets para manejar la contrasena de MySQL.

Secret usado:

```text
db_password
```

Crear secret:

```bash
echo "MiPasswordSegura123" | docker secret create db_password -
```

Verificar:

```bash
docker secret ls
```

El servicio MySQL lee la contrasena desde:

```text
/run/secrets/db_password
```

## Docker Configs

Docker Configs se usa para inyectar archivos no sensibles dentro de los servicios.

Configs definidos:

| Config | Archivo | Destino |
| --- | --- | --- |
| `nginx_config_v3` | `nginx.conf` | `/etc/nginx/conf.d/default.conf` |
| `frontend_index_v3` | `index.html` | `/usr/share/nginx/html/index.html` |
| `backend_server_v2` | `server.js` | `/app/server.js` |

Verificar:

```bash
docker config ls
```

## Volumen Persistente

La base de datos usa el volumen `db_data` para conservar datos aunque el contenedor se recree.

Definicion:

```yaml
volumes:
  db_data:
```

Verificar:

```bash
docker volume ls
```

## Preparacion En AWS

El cluster se ejecuta sobre instancias EC2 con Docker instalado.

Puertos requeridos entre nodos:

| Puerto | Protocolo | Uso |
| --- | --- | --- |
| `2377` | TCP | Administracion del cluster Swarm |
| `7946` | TCP/UDP | Comunicacion entre nodos |
| `4789` | UDP | Trafico overlay |

Puertos publicos para la aplicacion:

| Puerto | Uso |
| --- | --- |
| `80` | Frontend web y API mediante Nginx |
| `8090` | Docker Visualizer |

## Crear El Cluster Swarm

En el nodo manager:

```bash
docker swarm init --advertise-addr IP_PRIVADA_MANAGER
```

Obtener comando para unir workers:

```bash
docker swarm join-token worker
```

En cada worker, ejecutar el comando generado:

```bash
docker swarm join --token TOKEN IP_PRIVADA_MANAGER:2377
```

Verificar nodos:

```bash
docker node ls
```

## Desplegar El Stack

Desde el nodo manager, dentro de la carpeta del proyecto:

```bash
docker stack deploy -c docker-compose.yml techretail
```

Ver servicios:

```bash
docker stack services techretail
```

Ver tareas del frontend:

```bash
docker service ps techretail_frontend --filter desired-state=running
```

Ver tareas del backend:

```bash
docker service ps techretail_backend --filter desired-state=running
```

## Escalado Dinamico

Reducir frontend a 3 replicas:

```bash
docker service scale techretail_frontend=3
```

Verificar:

```bash
docker stack services techretail
```

Escalar frontend a 5 replicas:

```bash
docker service scale techretail_frontend=5
```

Verificar distribucion:

```bash
docker service ps techretail_frontend --filter desired-state=running
```

## Pruebas Funcionales

### Frontend

```text
http://IP_PUBLICA_MANAGER/
```

Debe cargar la pagina web de TechRetail.

### API Health

```text
http://IP_PUBLICA_MANAGER/api/health
```

Debe devolver JSON con `status: ok`.

### Productos

```text
http://IP_PUBLICA_MANAGER/api/products
```

Debe devolver la lista de productos de ejemplo.

### Visualizer

```text
http://IP_PUBLICA_MANAGER:8090/
```

Debe mostrar los nodos y contenedores distribuidos en el cluster.

## Comandos De Operacion

Ver nodos:

```bash
docker node ls
```

Ver servicios:

```bash
docker stack services techretail
```

Ver logs:

```bash
docker service logs techretail_backend --tail 50
```

Ver secrets:

```bash
docker secret ls
```

Ver configs:

```bash
docker config ls
```

Ver redes overlay:

```bash
docker network ls --filter driver=overlay
```

Eliminar stack:

```bash
docker stack rm techretail
```

## Administracion De Instancias AWS

Iniciar instancias:

```powershell
aws ec2 start-instances --instance-ids ID_MANAGER ID_WORKER_1 ID_WORKER_2
```

Esperar estado correcto:

```powershell
aws ec2 wait instance-status-ok --instance-ids ID_MANAGER ID_WORKER_1 ID_WORKER_2
```

Conectarse al manager:

```powershell
ssh -i .\techretail-swarm-key.pem ec2-user@IP_PUBLICA_MANAGER
```

Detener instancias:

```powershell
aws ec2 stop-instances --instance-ids ID_MANAGER ID_WORKER_1 ID_WORKER_2
```

## Seguridad

La llave privada `.pem` no debe subirse al repositorio.

El proyecto ignora archivos sensibles como:

```text
*.pem
*.key
*.crt
*.env
```

## Resumen De Funcionamiento

1. El usuario entra a la IP publica del manager.
2. Docker Swarm recibe la solicitud mediante el routing mesh.
3. La solicitud llega a una replica del frontend Nginx.
4. El frontend sirve la pagina web.
5. Las llamadas `/api/` son redirigidas al backend Node.js.
6. El backend responde usando la red overlay para comunicarse con servicios internos.
7. MySQL mantiene persistencia con volumen.
8. Redis funciona como servicio de cache interno.
9. Visualizer muestra graficamente la distribucion de servicios.
10. Swarm permite escalar replicas sin detener el stack.
