Endpoints GSO: 192.168.10.81:8023
-- SIN TOKEN
GET
/api/{groupCode}/Country/GetByCompany
{
  "statusResult": true,
  "dataRecords": 0,
  "dataResult": {
    "countryId": "string",
    "name": "string",
    "currency": "string",
    "sapCode": "string",
    "accountingCodeOne": "string",
    "accountingCodeTwo": "string",
    "typeCompany": "string",
    "applicationId": 0,
    "companyProductId": 0
  },
  "messageResult": "string"
}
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