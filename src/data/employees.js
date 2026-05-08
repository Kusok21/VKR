export const employees = [
  {
    id: "374ed1e4-481b-4074-a26e-6137657c6e35",
    fullName: "Даниил Фролов",
    position: "Генеральный директор",
    accessLevel: 3,
    picture: "374ed1e4-481b-4074-a26e-6137657c6e35/1.jpg",
  },
  {
    id: "88421e2c-ca7a-4332-815f-6e12824e2d05",
    fullName: "Стас Семиколенов",
    position: "Заместитель генерального директора",
    accessLevel: 2,
    picture: "/88421e2c-ca7a-4332-815f-6e12824e2d05/1.jpg",
  },
  {
    id: "43332f46-89a4-435c-880e-4d72bb51149a",
    fullName: "Даня Терновой",
    position: "Инженер",
    accessLevel: 1,
    picture: "43332f46-89a4-435c-880e-4d72bb51149a/1.jpg",
  },
  {
    id: "b8476d8d-bd7e-405f-aa66-9a22a9727930",
    fullName: "Илья Шукшин",
    position: "Инженер",
    accessLevel: 1,
    picture: "/b8476d8d-bd7e-405f-aa66-9a22a9727930/1.jpg",
  },
  {
    id: "0c2f5599-9296-4f94-97d5-e773043188ae",
    fullName: "Дима Викторов",
    position: "Инженер",
    accessLevel: 1,
    picture: "/0c2f5599-9296-4f94-97d5-e773043188ae/1.jpg",
  },
];

export function getEmployeeById(id) {
  return employees.find((employee) => employee.id === id);
}

export function getPositionById(id) {
  return getEmployeeById(id)?.position || "Инженер";
}

export function getAccessLevelByEmployeeId(id) {
  return getEmployeeById(id)?.accessLevel || 1;
}
