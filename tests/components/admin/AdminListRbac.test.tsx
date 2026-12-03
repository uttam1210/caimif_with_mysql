import React from "react";
import { render, screen } from "@testing-library/react";
import BookList from "@/components/admin/dashboard/book/BookList";
import MessageList from "@/components/admin/dashboard/contact/MessageList";
import MemberList from "@/components/admin/dashboard/team/MemberList";

describe("Admin Dashboard Edit/Delete RBAC visibility", () => {
  const pagination = { total: 1, page: 1, limit: 20, totalPages: 1 };

  const sampleBook = {
    id: "book-1",
    year: 2026,
    domain: "AI",
    title: "AI Systems",
    bookAuthor: "Dr. Rao",
    authorFromCaimif: "Dr. Rao",
    otherAuthors: null,
    publisher: "Springer",
    indexing: "Scopus",
    quartile: "Q1",
    weblink: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  };

  const sampleMember = {
    id: "tm-1",
    category: "PROFESSOR" as const,
    name: "Dr. Rao",
    designation: "Professor",
    about: null,
    school: null,
    department: null,
    email: null,
    qualification: null,
    specializations: [],
    certifications: [],
    areaOfInterest: null,
    linkedinUrl: null,
    shardaProfileUrl: null,
    otherUrl: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  };

  const sampleInquiry = {
    id: "inq-1",
    name: "Alice",
    email: "alice@example.com",
    subject: "Query",
    message: "Hello",
    createdAt: "2026-01-01T00:00:00.000Z",
  };

  it("hides Edit and Delete buttons when canManageRecords is false (non-SecurityAdmin)", () => {
    render(
      <>
        <BookList
          books={[sampleBook]}
          pagination={pagination}
          search=""
          isLoading={false}
          canManageRecords={false}
          onSearchChange={jest.fn()}
          onPageChange={jest.fn()}
          onEdit={jest.fn()}
          onDelete={jest.fn()}
        />
        <MemberList
          members={[sampleMember]}
          pagination={pagination}
          search=""
          categoryFilter=""
          isLoading={false}
          canManageRecords={false}
          onSearchChange={jest.fn()}
          onCategoryChange={jest.fn()}
          onPageChange={jest.fn()}
          onEdit={jest.fn()}
          onDelete={jest.fn()}
        />
        <MessageList
          items={[sampleInquiry]}
          pagination={pagination}
          search=""
          isLoading={false}
          canManageRecords={false}
          onSearchChange={jest.fn()}
          onPageChange={jest.fn()}
          onDelete={jest.fn()}
        />
      </>
    );

    expect(screen.queryByRole("button", { name: "Edit" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Delete" })).not.toBeInTheDocument();
  });

  it("shows Edit and Delete buttons when canManageRecords is true (SecurityAdmin)", () => {
    render(
      <>
        <BookList
          books={[sampleBook]}
          pagination={pagination}
          search=""
          isLoading={false}
          canManageRecords
          onSearchChange={jest.fn()}
          onPageChange={jest.fn()}
          onEdit={jest.fn()}
          onDelete={jest.fn()}
        />
        <MessageList
          items={[sampleInquiry]}
          pagination={pagination}
          search=""
          isLoading={false}
          canManageRecords
          onSearchChange={jest.fn()}
          onPageChange={jest.fn()}
          onDelete={jest.fn()}
        />
      </>
    );

    expect(screen.getAllByRole("button", { name: "Edit" })).toHaveLength(1);
    expect(screen.getAllByRole("button", { name: "Delete" })).toHaveLength(2);
  });
});
