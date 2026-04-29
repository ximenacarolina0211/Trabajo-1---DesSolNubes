# TechRetail - Despliegue con Docker Swarm

Proyecto practico para desplegar una arquitectura de microservicios usando Docker Swarm. El caso simula la modernizacion de la plataforma de comercio electronico TechRetail, con servicios distribuidos, red overlay, secretos, configs, persistencia y escalado horizontal.

## Arquitectura

El stack contiene los siguientes servicios:

| Servicio | Imagen | Replicas | Descripcion |
| --- | --- | --- | --- |
| frontend | nginx:alpine | 3 | Sitio web de la tienda en linea |
| backend | node:18-alpine | 2 | Servicio backend de la aplicacion |
| database | mysql:8 | 1 | Base de datos MySQL con persistencia |
| cache | redis:7-alpine | 1 | Cache para mejorar tiempos de respuesta |
| visualizer | dockersamples/visualizer | 1 | Visualizacion del cluster Swarm |

La comunicacion interna usa la red overlay `techretail_net`. La base de datos usa el volumen `db_data` para mantener la informacion aunque el contenedor sea recreado.

## Archivos del proyecto

| Archivo | Descripcion |
| --- | --- |
| docker-compose.yml | Definicion del stack Docker Swarm |
| nginx.conf | Configuracion no sensible montada como Docker Config |
| index.html | Pagina principal del frontend TechRetail |
| server.js | API backend Node.js con endpoints de salud y catalogo |
| README.md | Documentacion del despliegue |

## Requisitos

- Docker instalado en todos los nodos.
- Cluster Docker Swarm con 1 nodo manager y 2 nodos worker.
- Puerto `80` disponible para el frontend.
- Puerto `8090` disponible para Docker Visualizer.

## Crear el cluster Swarm

En el nodo manager:

```bash
docker swarm init --advertise-addr <IP_MANAGER>
```

Obtener el comando para unir workers:

```bash
docker swarm join-token worker
```

En cada nodo worker, ejecutar el comando generado:

```bash
docker swarm join --token <TOKEN> <IP_MANAGER>:2377
```

Verificar los nodos:

```bash
docker node ls
```

## Crear el secret

El stack espera un secret externo llamado `db_password`.

```bash
echo "MiPasswordSegura123" | docker secret create db_password -
```

## Desplegar el stack

Desde la carpeta del proyecto:

```bash
docker stack deploy -c docker-compose.yml techretail
```

Ver los servicios:

```bash
docker stack services techretail
```

Ver las tareas del frontend:

```bash
docker service ps techretail_frontend
```

Ver logs del backend:

```bash
docker service logs techretail_backend
```

Probar la API:

```bash
curl http://localhost/api/health
curl http://localhost/api/products
```

## Escalado dinamico

Escalar el frontend de 3 a 5 replicas:

```bash
docker service scale techretail_frontend=5
```

Verificar el cambio:

```bash
docker service ps techretail_frontend
docker stack services techretail
```

## Acceso a los servicios

Frontend:

```text
http://<IP_MANAGER>/
```

Docker Visualizer:

```text
http://<IP_MANAGER>:8090/
```

## Limpieza

Eliminar el stack:

```bash
docker stack rm techretail
```

Salir del cluster Swarm:

```bash
docker swarm leave --force
```

## Evidencias recomendadas

Para el informe y video, capturar:

- Resultado de `docker node ls`.
- Resultado de `docker stack services techretail`.
- Resultado de `docker service ps techretail_frontend`.
- Escalado con `docker service scale techretail_frontend=5`.
- Visualizer abierto en el navegador.
- Acceso al frontend desde el navegador.

## Notas tecnicas

- `db_password` se gestiona con Docker Secrets porque contiene una credencial.
- `nginx.conf` se gestiona con Docker Configs porque es configuracion no sensible.
- MySQL se limita al nodo manager mediante `placement.constraints`.
- `frontend` y `backend` usan replicas para demostrar alta disponibilidad y escalado horizontal.
