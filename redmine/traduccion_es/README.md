# Traducción al español

La traducción oficial de Redmine 6.1.7 deja en inglés unos 175 textos, como "Copy link", "Delete petición", "Save consulta personalizada" o "Auto watch". Este plugin los agrega en español, y Redmine los toma porque carga los textos de los plugins después de los suyos.

## Instalar

```bash
sudo cp -r traduccion_es /var/www/redmine/plugins/
sudo chown -R www-data:www-data /var/www/redmine/plugins/traduccion_es
sudo systemctl reload apache2
```

Si Redmine está en otra carpeta, cambia `/var/www/redmine` por la ruta de la instalación. No hace falta migrar la base de datos. Para quitarlo, se borra la carpeta y se recarga Apache.
