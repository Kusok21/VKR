import React, { useState } from 'react';
import { Link } from 'react-router-dom';

function UserSelect() {
  const [selected, setSelected] = useState(null);
  const [customUser, setCustomUser] = useState(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [showPasswordPrompt, setShowPasswordPrompt] = useState(false);
  const [password, setPassword] = useState('');

  const convertBase64 = (file) => {
    // Функция для конвертации файла в base64
  };

  const handleFileChange = async (e) => {
    const files = e.target.files;
    if (files == null || files.length === 0) {
      setErrorMessage("No files wait for import.");
      return;
    }
    let file = files[0];
    let name = file.name;
    let suffixArr = name.split(".");
    let suffix = suffixArr[suffixArr.length - 1];
    if (suffix !== "png" && suffix !== "jpg" && suffix !== "jpeg") {
      setErrorMessage("Only support png, jpg, or jpeg files.");
      return;
    }

    const base64 = await convertBase64(file);

    const user = {
      id: "custom",
      fullName: name,
      type: "CUSTOM",
      picture: base64,
    };

    setCustomUser(user);
    setSelected(user);
    setShowPasswordPrompt(true); // Отображение окна для ввода пароля
  };

  const handlePasswordChange = (event) => {
    setPassword(event.target.value);
  };

  const handleSubmitPassword = () => {
    console.log('Введенный пароль:', password);
    setShowPasswordPrompt(false);
  };

  return (
    <div>
      {/* ... остальная часть кода ... */}
      <input
        id="dropzone-file"
        type="file"
        accept=".png, .jpg, .jpeg"
        className="hidden"
        onChange={handleFileChange}
      />
      {/* ... */}
      {showPasswordPrompt && (
        <div>
          <input
            type="password"
            value={password}
            onChange={handlePasswordChange}
          />
          <button onClick={handleSubmitPassword}>Отправить</button>
        </div>
      )}
      {/* ... */}
    </div>
  );
}

export default UserSelect;