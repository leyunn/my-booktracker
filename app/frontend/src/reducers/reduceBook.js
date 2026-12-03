const reduceBook = (book) => (book.volumeInfo ? {
  id: book.id,
  volumeInfo: {
    title: book.volumeInfo.title,
    authors: book.volumeInfo.authors,
    publishedDate: book.volumeInfo.publishedDate,
    description: book.volumeInfo.description,
    pageCount: book.volumeInfo.pageCount,
    previewLink: book.volumeInfo.previewLink,
    imageLinks: book.volumeInfo.imageLinks,
  },
} : { id: book.id, volumeInfo: {} });

export default reduceBook;
