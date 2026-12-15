#!/bin/sh
# Azure App Service startup command:  sh startup.sh
# App Service sets PORT (8080). HOSTNAME is the container's name there, so bind to all interfaces explicitly.
export HOSTNAME=0.0.0.0
export NODE_ENV=production
exec node server.js
