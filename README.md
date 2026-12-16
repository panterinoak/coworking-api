# Reservas de salas de coworking
API NestJS, adaptador Express, TypeScript, SQL Server, Redis y Keycloak. Laboratorio local para Node 24 y Docker Compose v2 con contenedores Linux x86-64. Necesita conexión para descargar paquetes e imágenes. Antes de iniciar, revise y acepte las condiciones de SQL Server Developer solo si corresponden a su uso de desarrollo. Compose incluye ACCEPT_EULA=Y para ese entorno.

## Instalación
Coloque coworking-api y coworking-db en una misma carpeta. En la terminal de coworking-api ejecute, en orden, cada línea. En Windows puede usar npm.cmd.
```
npm install
npm run preparar
npm test
npm run build
npm run infra
npm run inicializar
npm start
```
Mantenga abierta esa terminal. En una segunda terminal de coworking-api ejecute `npm run smoke`. La prueba crea usuarios de laboratorio y una sala exclusiva por ejecución, comprueba Redis, SSE, la reserva simultánea de dos cuentas, permisos, cancelación y filas SQL. Deja la sala deshabilitada y un informe sin tokens en local/evidencia.json. Es una prueba para una base local aislada. Detenga la API con Ctrl+C y use `npm run detener`. Para reiniciar use infra, inicializar y start. No borre .env mientras existan los volúmenes.

## Demostración
Abra request.http en VS Code con REST Client. Ejecute los bloques en orden, renueve los tokens al vencer y vuelva a consultar disponibilidad después del alta y la cancelación. Si cambia PORT ajuste @url. La API solo escucha en 127.0.0.1. Los contenedores usan puertos locales 14339, 6389 y 8180. El reloj usa UTC con Z. En Lima, 15:00 UTC corresponde a 10:00. Para una sesión humana use npm run sesion, abra el enlace mostrado, registre una identidad de prueba y use su token local en REST Client. Si el cliente no admite archivos en cabeceras, cargue el valor en una variable privada de su editor. No pegue tokens en archivos rastreados. La sesión de navegador pertenece a Keycloak. La API valida cada JWT.

## Diseño
- main.ts configura módulos, registro por petición, validación global y respuestas de error. dto.ts define las entradas.
- identidad.ts valida emisor, firma, audiencia, expiración y cliente. Solo el cliente confidencial admin tiene privilegios. Alfa y beta son cuentas de servicio para pruebas. Escritorio usa código con PKCE.
- agenda.ts separa las rutas de las reglas del servicio. datos.ts contiene el repositorio parametrizado y fábricas de conexiones inyectadas a través de Datos. El procedimiento en SQL es la autoridad de escritura.
- Redis almacena el catálogo durante 30 segundos. Su caída puede retrasar avisos entre procesos y la renovación del catálogo. GET /salas/libres consulta SQL. Reconecte el flujo y vuelva a consultar tras cortes. No se garantiza entrega de eventos desconectados. El cambio de estado de una sala impide altas futuras y conserva las anteriores.
- La validación independiente de reglas no sustituye la prueba de integración. Si falla el arranque, revise docker compose ps, docker compose logs identidad y la carpeta hermana coworking-db. Nunca comparta .env, local/, tokens ni salidas que contengan contraseñas.

## Alcance
Entorno de demostración. Para despliegue externo configure HTTPS, emisor productivo, un gestor de secretos, roles por usuario, límites de tráfico, rotación de claves y copias de seguridad. Los contenedores de desarrollo y las credenciales de prueba son exclusivamente locales. El archivo de bloqueo se omite por consigna académica. Registre npm ls --depth=0 en cada ejecución para conservar las versiones observadas.
