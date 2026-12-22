
import React from "react";

import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Paper from "@mui/material/Paper";

import moment from "moment";

export default function BasicTable({ tableData }) {
  const rows = Array.isArray(tableData?.uploadedImages)
    ? tableData.uploadedImages
    : [];

  return (
    <div className="recent-uploads-table">
      <TableContainer
        component={Paper}
        elevation={0}
        className="recent-uploads-container"
      >
        <Table
          className="recent-uploads-mui-table"
          aria-label="Recent uploaded images"
          stickyHeader
        >
          <TableHead>
            <TableRow>
              <TableCell align="left">
                IMAGE
              </TableCell>

              <TableCell align="right">
                UPLOADED DATE
              </TableCell>
            </TableRow>
          </TableHead>

          <TableBody>
            {rows.map((row, index) => {
              const imageName = row?.name || `image-${index + 1}`;
              const uploadedDate = row?.uploadedAt;

              const formattedDate =
                uploadedDate && moment(uploadedDate).isValid()
                  ? moment(uploadedDate).format("DD MMM YYYY")
                  : "Date unavailable";

              return (
                <TableRow
                  key={`${imageName}-${index}`}
                  hover
                >
                  <TableCell
                    component="th"
                    scope="row"
                    className="recent-upload-image-cell"
                  >
                    <div className="recent-upload-image-info">
                      <div className="recent-upload-image-icon">
                        <span>IMG</span>
                      </div>

                      <a
                        href={`http://localhost:4000/load/${encodeURIComponent(
                          imageName
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="recent-upload-image-link"
                        title={`Open ${imageName}`}
                      >
                        {imageName}
                      </a>
                    </div>
                  </TableCell>

                  <TableCell
                    align="right"
                    className="recent-upload-date-cell"
                  >
                    <span className="recent-upload-date">
                      {formattedDate}
                    </span>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </TableContainer>
    </div>
  );
}
