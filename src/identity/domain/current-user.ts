export interface CurrentUser {
  id: string;
  displayName: string;
  entityId: string;
  entityCode: string;
  entityName: string;
}

export interface NewUser {
  entityId: string;
  token: string;
  displayName: string;
}
