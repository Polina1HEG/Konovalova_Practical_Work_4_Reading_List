// Ключи хранилищ
const BOOKS_KEY = "readingList_books";
const FILTER_KEY = "readingList_filter";
const DRAFT_KEY = "readingList_draft";

const VALID_FILTERS = ["all", "unread", "read"];
const VALID_STATUSES = ["unread", "read"];

const form = document.querySelector("#book-form");
const input = document.querySelector("#book-input");
const list = document.querySelector("#book-list");
const emptyState = document.querySelector("#empty-state");
const count = document.querySelector("#book-count");
const message = document.querySelector("#form-message");
const filterButtons = document.querySelectorAll(".filter-button");

let books = [];
let currentFilter = "all";

// Функция проверяет, что пришедший объект действительно похож на книгу
function isValidBook(book) {
  return book !== null
    && typeof book === "object"
    && (typeof book.id === "string" || typeof book.id === "number")
    && typeof book.title === "string"
    && book.title.trim().length > 0
    && VALID_STATUSES.includes(book.status);
}

// Загружает и проверяет список из localStorage.
function loadBooks() {
  try {
    const savedBooks = localStorage.getItem(BOOKS_KEY);

    if (savedBooks === null) {
      return [];
    }

    const parsedBooks = JSON.parse(savedBooks);

    // Проверка
    if (!Array.isArray(parsedBooks) || !parsedBooks.every(isValidBook)) {
      throw new Error("Сохранённый список имеет неверную структуру.");
    }

    return parsedBooks;
  } catch (error) {
    console.warn("Не удалось загрузить список:", error);
    showStorageWarning("Сохранённый список повреждён или недоступен. Открыт пустой список.");
    return [];
  }
}

// Загружает сохранённый фильтр.
function loadFilter() {
  try {
    const savedFilter = localStorage.getItem(FILTER_KEY);
    return VALID_FILTERS.includes(savedFilter) ? savedFilter : "all";
  } catch (error) {
    console.warn("Не удалось загрузить фильтр:", error);
    showStorageWarning("Не удалось прочитать сохранённый фильтр. Выбран режим «Все».");
    return "all";
  }
}

// Сохраняет весь массив после каждого изменения.
function saveBooks() {
  try {
    localStorage.setItem(BOOKS_KEY, JSON.stringify(books));
  } catch (error) {
    console.warn("Не удалось сохранить список:", error);
    showStorageWarning("Не удалось сохранить список в браузере. Данные пока доступны в этой странице.");
  }
}

// Сохраняет выбранный фильтр.
function saveFilter() {
  try {
    localStorage.setItem(FILTER_KEY, currentFilter);
  } catch (error) {
    console.warn("Не удалось сохранить фильтр:", error);
    showStorageWarning("Не удалось сохранить выбранный фильтр.");
  }
}

// Предупреждение выводится в интерфейсе.
function showStorageWarning(text) {
  message.textContent = text;
}

// Сохраняет черновик в sessionStorage.
function saveDraft() {
  try {
    sessionStorage.setItem(DRAFT_KEY, input.value);
  } catch (error) {
    console.warn("Не удалось сохранить черновик:", error);
    showStorageWarning("Не удалось сохранить черновик этой вкладки.");
  }
}

// Восстанавливает незавершённый ввод после обновления страницы.
function restoreDraft() {
  try {
    const draft = sessionStorage.getItem(DRAFT_KEY);
    if (draft !== null) {
      input.value = draft;
    }
  } catch (error) {
    console.warn("Не удалось восстановить черновик:", error);
    showStorageWarning("Не удалось восстановить черновик.");
  }
}

// Удаляет ключ черновика после успешного добавления.
function clearDraft() {
  try {
    sessionStorage.removeItem(DRAFT_KEY);
  } catch (error) {
    console.warn("Не удалось удалить черновик:", error);
    showStorageWarning("Не удалось удалить ключ черновика из sessionStorage.");
  }
}

// Возвращает массив, подходящий для текущего фильтра.
function getVisibleBooks() {
  if (currentFilter === "read") {
    return books.filter((book) => book.status === "read");
  }

  if (currentFilter === "unread") {
    return books.filter((book) => book.status === "unread");
  }
  return books;
}

// Создаёт строку списка.
function createBookElement(book) {
  const item = document.createElement("li");
  item.className = "book-item";

  const toggleButton = document.createElement("button");
  toggleButton.type = "button";
  toggleButton.className = "status-toggle";
  toggleButton.setAttribute("aria-label", book.status === "read"
    ? "Отметить как непрочитанную"
    : "Отметить как прочитанную");

  if (book.status === "read") {
    toggleButton.classList.add("is-read");
    toggleButton.textContent = "✔";
  } else {
    toggleButton.textContent = "";
  }

  toggleButton.addEventListener("click", () => toggleBookStatus(book.id));

  const title = document.createElement("span");
  title.className = "book-title";
  title.textContent = book.title;
  if (book.status === "read") {
    title.classList.add("is-read");
  }

  const status = document.createElement("span");
  status.className = "status-label";
  status.textContent = book.status === "read" ? "Прочитано" : "К прочтению";

  const deleteButton = document.createElement("button");
  deleteButton.type = "button";
  deleteButton.className = "delete-button";
  deleteButton.textContent = "Удалить";
  deleteButton.setAttribute("aria-label", `Удалить книгу: ${book.title}`);
  deleteButton.addEventListener("click", () => deleteBook(book.id));

  item.append(toggleButton, title, status, deleteButton);
  return item;
}

// Полностью обновляет отображение на основе массива и выбранного фильтра.
function renderBooks() {
  list.replaceChildren();

  const visibleBooks = getVisibleBooks();
  visibleBooks.forEach((book) => {
    list.append(createBookElement(book));
  });

  count.textContent = String(books.length);
  emptyState.hidden = visibleBooks.length !== 0;

  // Отмечаем активную кнопку фильтра и обновляем доступное состояние.
  filterButtons.forEach((button) => {
    const isActive = button.dataset.filter === currentFilter;
    button.classList.toggle("is-active", isActive);
    button.setAttribute("aria-pressed", String(isActive));
  });
}

// Добавление новой записи с проверкой названия.
function addBook(titleText) {
  const cleanTitle = titleText.trim();

  if (cleanTitle.length === 0) {
    message.textContent = "Введите название книги — пустую запись добавить нельзя.";
    input.focus();
    return false;
  }

  const newBook = {
    id: (typeof crypto !== "undefined" && crypto.randomUUID)
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(16).slice(2)}`,
    title: cleanTitle,
    status: "unread"
  };

  books.push(newBook);
  saveBooks();
  renderBooks();
  message.textContent = "";
  input.value = "";
  clearDraft();
  input.focus();
  return true;
}

// Переключает статус выбранной записи.
function toggleBookStatus(id) {
  books = books.map((book) => {
    if (book.id === id) {
      return { ...book, status: book.status === "read" ? "unread" : "read" };
    }
    return book;
  });

  saveBooks();
  renderBooks();
}

// Удаляет запись из массива.
function deleteBook(id) {
  books = books.filter((book) => book.id !== id);
  saveBooks();
  renderBooks();
}

// Обработчик формы добавления.
form.addEventListener("submit", (event) => {
  event.preventDefault();
  addBook(input.value);
});

// При каждом вводе сохраняем черновик текущей вкладки.
input.addEventListener("input", () => {
  saveDraft();
  message.textContent = "";
});

// Переключение фильтра не меняет исходный массив.
filterButtons.forEach((button) => {
  button.addEventListener("click", () => {
    currentFilter = button.dataset.filter;
    saveFilter();
    renderBooks();
  });
});

// Начальная загрузка приложения.
books = loadBooks();
currentFilter = loadFilter();
restoreDraft();
renderBooks();
