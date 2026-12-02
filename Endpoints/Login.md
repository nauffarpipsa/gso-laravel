Endpoints GSO: 192.168.10.81:8023
-- SIN TOKEN
------------------------------------------------------------
GET
/api/intercompany/Company/GetCompanies
Obtiene las compañías del combobox de login. `companyGroup` es el groupCode de todos los endpoints siguientes.
{
  "statusCode": 200,
  "statusResult": true,
  "dataRecords": 3,
  "dataResult": [
    {
      "companyName": "Nauffar Germany Doors and Windows S.A.",
      "companyGroup": "DW"
    },
    {
      "companyName": "Procesadora Industrial de Plasticos S.A",
      "companyGroup": "PI"
    },
    {
      "companyName": "Procesadora Manufacturing",
      "companyGroup": "PIMFG"
    }
  ],
  "messageResult": "¡La solicitud ha tenido éxito!"
}
-----------------------------------------------------------------
GET
/api/{groupCode}/Country/GetByCompany
Variables de sesión: sapCode (código de compañía), applicationId (login),
companyProductId (MerchandiseMovements), countryId, name (país), currency.
typeCompany se omite: usar companyGroup del GetCompanies.
{
  "statusCode": 200,
  "statusResult": true,
  "dataRecords": 4,
  "dataResult": [
    {
      "sapCode": "20",
      "typeCompany": "PI",
      "applicationId": 55,
      "companyProductId": 104,
      "countryId": "GT",
      "name": "GUATEMALA",
      "currency": "GTQ"
    },
    {
      "sapCode": "3000000",
      "typeCompany": "PI",
      "applicationId": 55,
      "companyProductId": 104,
      "countryId": "HN",
      "name": "HONDURAS",
      "currency": "HNL"
    },
    {
      "sapCode": "30",
      "typeCompany": "PI",
      "applicationId": 55,
      "companyProductId": 104,
      "countryId": "NI",
      "name": "NICARAGUA",
      "currency": "NIO"
    },
    {
      "sapCode": "3200000",
      "typeCompany": "PI",
      "applicationId": 55,
      "companyProductId": 104,
      "countryId": "SV",
      "name": "EL SALVADOR",
      "currency": "USD"
    }
  ],
  "messageResult": "¡La solicitud ha tenido éxito!"
}
-------------------------------------------------------


---------------------------------------------------------------------------------------------------
POST
/api/{groupCode}/Auth
Autentica un usuario y devuelve el token de acceso, el refresh token y la sesión.
{
  "domain": "promasa.hn",
  "userName": "string",
  "password": "string",
  "countryCode": "string",
  "appId": 0
}
200
{
  "statusResult": true,
  "dataRecords": 0,
  "dataResult": {
    "userId": 0,
    "name": "string",
    "userName": "string",
    "password": "string",
    "email": "string",
    "roleId": 0,
    "domainId": 0,
    "employeeCode": "string",
    "active": true,
    "role": "string",
    "appId": 0,
    "userRoles": [
      {
        "userRoleAppId": 0,
        "appId": 0,
        "appName": "string",
        "roleId": 0,
        "roleName": "string",
        "active": true
      }
    ],
    "permissions": [
      {
        "permissionId": 0,
        "path": "string",
        "description": "string",
        "icon": "string",
        "fatherId": 0,
        "typeId": 0,
        "active": true,
        "position": 0
      }
    ],
    "menu": [
      {
        "menuId": 0,
        "label": "string",
        "routerLink": "string",
        "icon": "string",
        "positionId": 0,
        "items": [
          "string"
        ]
      }
    ],
    "token": "string",
    "refreshToken": "string"
  },
  "messageResult": "string"
}

----------------------------------------------------------------
POST
/api/{groupCode}/Auth/refresh
{
  "refreshToken": "string"
}
200 	
Nuevo token de acceso y el mismo refresh token.
{
  "statusResult": true,
  "dataRecords": 0,
  "dataResult": {
    "token": "string",
    "refreshToken": "string"
  },
  "messageResult": "string"
}
400 	
No se envió el refresh token.
{
  "statusResult": true,
  "dataRecords": 0,
  "dataResult": {
    "token": "string",
    "refreshToken": "string"
  },
  "messageResult": "string"
}
401	
El refresh token es inválido, venció o la sesión se cerró.
{
  "statusResult": true,
  "dataRecords": 0,
  "dataResult": {
    "token": "string",
    "refreshToken": "string"
  },
  "messageResult": "string"
}

----------------------------------------------------
POST
/api/{groupCode}/Auth/logout
Cierra la sesión del usuario invalidando el token enviado en el encabezado Authorization. (Solo responde 200)